import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type DocumentData,
} from 'firebase/firestore'
import { CallStage } from '../components/CallStage'
import { auth, db } from '../lib/firebase'
import { errorMessage } from '../lib/errors'
import { startRing, stopRing, unlockRing } from '../lib/ring'
import { addCallerCandidate, addOwnerCandidate, saveAnswer, saveOffer, settleCall } from '../lib/calls'
import { loadIceServers } from '../lib/ice'
import { applyVideoQuality, PeerCall, requestCallCamera, requestCallMedia } from '../lib/peer'
import { normalizeVideoQuality, type CallMedia, type CallStatus, type VideoQuality } from '../lib/types'

type Phase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ending'

export interface CallSession {
  phase: Phase
  callId: string | null
  role: 'caller' | 'owner' | null
  media: CallMedia
  callerName: string
  codeId: string
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  micMuted: boolean
  cameraOff: boolean
  info: string
  error: string
}

interface Live {
  peer: PeerCall | null
  callId: string | null
  role: 'caller' | 'owner' | null
  media: CallMedia
  unsubs: Array<() => void>
  timer: number
  offerGen: number
  answerGen: number
  restarting: boolean
}

interface StartCallInput {
  pageId: string
  ownerId: string
  media: CallMedia
  videoQuality: VideoQuality
  callerName: string
  codeId?: string
}

interface CallContextValue {
  session: CallSession
  startCall: (input: StartCallInput) => Promise<void>
  answerCall: (options?: { camera?: boolean }) => Promise<void>
  toggleMic: () => Promise<void>
  toggleCamera: () => Promise<void>
  declineCall: () => Promise<void>
  hangUp: () => Promise<void>
  startPresence: (pageId: string) => void
  stopPresence: () => void
}

const emptySession: CallSession = {
  phase: 'idle',
  callId: null,
  role: null,
  media: 'audio',
  callerName: '',
  codeId: '',
  localStream: null,
  remoteStream: null,
  micMuted: false,
  cameraOff: false,
  info: '',
  error: '',
}

const CallContext = createContext<CallContextValue | null>(null)

function callError(error: unknown): string {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError') return 'Allow the microphone and camera in your browser, then try again.'
  if (name === 'NotFoundError') return 'No microphone or camera was found on this device.'
  if (name === 'NotReadableError') return 'Another app is using the microphone or camera.'
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : ''
  if (code.startsWith('functions/')) return 'The call service is not available right now. Leave a message instead.'
  return errorMessage(error, 'The call could not connect. Leave a message instead.')
}

function sessionDescription(value: unknown): RTCSessionDescriptionInit | null {
  if (!value || typeof value !== 'object') return null
  const data = value as { type?: unknown; sdp?: unknown }
  if ((data.type !== 'offer' && data.type !== 'answer') || typeof data.sdp !== 'string' || !data.sdp) return null
  return { type: data.type, sdp: data.sdp }
}

function waitForCallField(callId: string, field: 'offer' | 'answer', timeoutMs: number): Promise<RTCSessionDescriptionInit> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      unsub()
      reject(new Error('The other side did not finish call setup.'))
    }, timeoutMs)
    const unsub = onSnapshot(doc(db, 'calls', callId), (snap) => {
      const description = sessionDescription(snap.data()?.[field])
      if (!description) return
      window.clearTimeout(timer)
      unsub()
      resolve(description)
    }, (error) => {
      window.clearTimeout(timer)
      reject(error)
    })
  })
}

export function CallProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<CallSession>(emptySession)
  const phaseRef = useRef<Phase>('idle')
  const live = useRef<Live>({
    peer: null,
    callId: null,
    role: null,
    media: 'audio',
    unsubs: [],
    timer: 0,
    offerGen: 0,
    answerGen: 0,
    restarting: false,
  })
  const uidRef = useRef<string | null>(null)
  const presencePage = useRef<string | null>(null)
  const presenceStatus = useRef<'available' | 'busy' | 'offline'>('available')
  const presenceTimer = useRef(0)
  const presenceGen = useRef(0)
  const finishRef = useRef<(status: 'ended' | 'missed' | 'declined', info: string) => Promise<void>>(async () => {})
  const sessionCallId = useRef<string | null>(null)
  const micMutedRef = useRef(false)
  const cameraOffRef = useRef(false)
  const videoQualityRef = useRef<VideoQuality>('standard')
  sessionCallId.current = session.callId

  const flushPresence = useCallback(async () => {
    const pageId = presencePage.current
    const uid = uidRef.current
    if (!pageId || !uid) return
    await setDoc(doc(db, 'presence', uid), {
      pageId,
      status: presenceStatus.current,
      lastSeen: serverTimestamp(),
    })
  }, [])

  const startPresence = useCallback(
    (pageId: string) => {
      presenceGen.current += 1
      presencePage.current = pageId
      if (presenceStatus.current === 'offline') presenceStatus.current = 'available'
      void flushPresence()
      window.clearInterval(presenceTimer.current)
      presenceTimer.current = window.setInterval(() => void flushPresence(), 12000)
    },
    [flushPresence],
  )

  const stopPresence = useCallback(() => {
    const gen = presenceGen.current
    const pageId = presencePage.current
    const uid = uidRef.current
    window.clearInterval(presenceTimer.current)
    presencePage.current = null
    window.setTimeout(() => {
      if (presenceGen.current !== gen || !pageId || !uid) return
      void setDoc(doc(db, 'presence', uid), {
        pageId,
        status: 'offline',
        lastSeen: serverTimestamp(),
      })
    }, 400)
  }, [])

  const releasePeer = useCallback(() => {
    live.current.unsubs.forEach((unsub) => unsub())
    live.current.unsubs = []
    window.clearTimeout(live.current.timer)
    live.current.peer?.close()
    live.current.peer = null
    live.current.callId = null
    live.current.restarting = false
  }, [])

  const showEnding = useCallback((info: string, media: CallMedia, callerName: string) => {
    phaseRef.current = 'ending'
    setSession({ ...emptySession, phase: 'ending', info, media, callerName })
    window.setTimeout(() => {
      if (phaseRef.current !== 'ending') return
      phaseRef.current = 'idle'
      setSession(emptySession)
    }, 1600)
  }, [])

  const finish = useCallback(
    async (status: 'ended' | 'missed' | 'declined', info: string) => {
      if (phaseRef.current === 'ending' || phaseRef.current === 'idle') return
      const callId = live.current.callId || sessionCallId.current
      const media = live.current.media
      const callerName = session.callerName
      phaseRef.current = 'ending'
      stopRing()
      releasePeer()
      presenceStatus.current = 'available'
      void flushPresence()
      if (callId) {
        try {
          await settleCall(callId, status)
        } catch (error) {
          console.error(errorMessage(error))
        }
      } else {
        console.error('Missing call id while ending the call')
      }
      showEnding(info, media, callerName)
    },
    [flushPresence, releasePeer, session.callerName, showEnding],
  )

  finishRef.current = finish

  const markLinked = useCallback(() => {
    if (phaseRef.current === 'ending' || phaseRef.current === 'idle') return
    phaseRef.current = 'active'
    window.clearTimeout(live.current.timer)
    setSession((current) => ({ ...current, phase: 'active', info: 'Connected' }))
  }, [])

  const restartCall = useCallback(async () => {
    const peer = live.current.peer
    const callId = live.current.callId
    if (!peer || !callId || live.current.role !== 'caller' || live.current.restarting) {
      if (live.current.role !== 'caller') return
      void finishRef.current('ended', 'Call ended')
      return
    }
    live.current.restarting = true
    setSession((current) => ({ ...current, info: 'Reconnecting…' }))
    try {
      live.current.offerGen += 1
      const offer = await peer.offer(true)
      await saveOffer(callId, offer, live.current.offerGen)
    } catch (error) {
      console.error(error)
      void finishRef.current('ended', 'Call ended')
    }
  }, [])

  const createPeer = useCallback((iceServers: RTCIceServer[]) => {
    return new PeerCall(
      iceServers,
      (stream) => {
        setSession((current) => ({ ...current, remoteStream: stream }))
      },
      () => markLinked(),
      () => {
        if (live.current.role === 'caller') void restartCall()
        else setSession((current) => ({ ...current, info: current.phase === 'active' ? 'Reconnecting…' : current.info }))
      },
    )
  }, [markLinked, restartCall])

  const listenToCandidates = useCallback((callId: string, side: 'callerCandidates' | 'ownerCandidates') => {
    const unsub = onSnapshot(collection(db, 'calls', callId, side), (snap) => {
      const peer = live.current.peer
      if (!peer) return
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return
        void peer.addCandidate(change.doc.data() as RTCIceCandidateInit)
      })
    })
    live.current.unsubs.push(unsub)
  }, [])

  const listenToCall = useCallback((callId: string) => {
    const unsub = onSnapshot(doc(db, 'calls', callId), (snap) => {
      const data = snap.data() as DocumentData | undefined
      if (!data || phaseRef.current === 'ending' || phaseRef.current === 'idle') return
      const status = String(data.status) as CallStatus
      const peer = live.current.peer
      if (peer && live.current.role === 'caller') {
        const answer = sessionDescription(data.answer)
        const answerGen = Number(data.answerGen ?? 0)
        if (answer && answerGen >= live.current.answerGen) {
          live.current.answerGen = answerGen
          void peer.setRemote(answer).catch((error) => console.error(error))
        }
      }
      if (peer && live.current.role === 'owner') {
        const offer = sessionDescription(data.offer)
        const offerGen = Number(data.offerGen ?? 0)
        if (offer && offerGen > live.current.offerGen) {
          live.current.offerGen = offerGen
          void peer.acceptOffer(offer).then((answer) => {
            live.current.answerGen = offerGen
            return saveAnswer(callId, answer, offerGen)
          }).catch((error) => console.error(error))
        }
      }
      if (status === 'active' && phaseRef.current !== 'active') {
        phaseRef.current = 'connecting'
        window.clearTimeout(live.current.timer)
        live.current.timer = window.setTimeout(() => {
          if (phaseRef.current === 'connecting') void finishRef.current('ended', 'Call ended')
        }, 25000)
        setSession((current) => ({
          ...current,
          phase: current.phase === 'active' ? 'active' : 'connecting',
          info: current.info === 'Connected' ? 'Connected' : 'Connecting…',
        }))
      }
      if (status === 'ended' || status === 'missed' || status === 'declined') {
        const info = status === 'declined' ? 'Call declined' : status === 'missed' ? 'No answer' : 'Call ended'
        const media = (data.media as CallMedia) ?? live.current.media
        releasePeer()
        presenceStatus.current = 'available'
        void flushPresence()
        showEnding(info, media, String(data.callerName ?? ''))
      }
    })
    live.current.unsubs.push(unsub)
  }, [flushPresence, releasePeer, showEnding])

  const startCall = useCallback(
    async ({ pageId, ownerId, media, videoQuality, callerName, codeId = '' }: StartCallInput) => {
      if (phaseRef.current !== 'idle') return
      const user = auth.currentUser
      if (!user) {
        setSession({ ...emptySession, error: 'Still connecting. Try again.' })
        return
      }
      phaseRef.current = 'outgoing'
      micMutedRef.current = false
      cameraOffRef.current = false
      videoQualityRef.current = videoQuality
      unlockRing()
      startRing('outgoing')
      live.current.role = 'caller'
      live.current.media = media
      live.current.offerGen = 0
      live.current.answerGen = 0
      const mediaPromise = requestCallMedia(media === 'video', videoQuality)
      setSession({
        ...emptySession,
        phase: 'outgoing',
        role: 'caller',
        media,
        callerName,
        codeId,
        info: 'Calling…',
      })
      let localStream: MediaStream | null = null
      try {
        localStream = await mediaPromise
        const callRef = doc(collection(db, 'calls'))
        live.current.callId = callRef.id
        await setDoc(callRef, {
          pageId,
          ownerId,
          callerId: user.uid,
          callerName,
          codeId,
          media,
          videoQuality,
          status: 'ringing',
          inboxLogged: false,
          createdAt: serverTimestamp(),
        })
        const iceServers = await loadIceServers(callRef.id)
        const peer = createPeer(iceServers)
        live.current.peer = peer
        peer.attachMedia(localStream, videoQuality, media === 'video')
        setSession((current) => ({ ...current, localStream, callId: callRef.id }))
        peer.listenLocalCandidates((candidate) => {
          void addCallerCandidate(callRef.id, candidate).catch((error) => console.error(error))
        })
        listenToCandidates(callRef.id, 'ownerCandidates')
        listenToCall(callRef.id)
        live.current.offerGen = 1
        const offer = await peer.offer()
        await saveOffer(callRef.id, offer, 1)
        live.current.timer = window.setTimeout(() => {
          if (phaseRef.current === 'outgoing' || phaseRef.current === 'connecting') {
            void finishRef.current('missed', 'No answer')
          }
        }, 45000)
      } catch (error) {
        console.error(error)
        stopRing()
        localStream?.getTracks().forEach((track) => track.stop())
        const callId = live.current.callId
        releasePeer()
        if (callId) void settleCall(callId, 'ended').catch(() => undefined)
        phaseRef.current = 'idle'
        live.current.role = null
        setSession({ ...emptySession, error: callError(error) })
      }
    },
    [createPeer, listenToCall, listenToCandidates, releasePeer],
  )

  const answerCall = useCallback(async (options?: { camera?: boolean }) => {
    const callId = live.current.callId
    if (!callId || phaseRef.current !== 'incoming') return
    const withCamera = options?.camera !== false
    micMutedRef.current = false
    cameraOffRef.current = live.current.media === 'video' && !withCamera
    phaseRef.current = 'connecting'
    const cameraOn = live.current.media === 'video' && withCamera
    const mediaPromise = requestCallMedia(cameraOn, 'standard')
    setSession((current) => ({ ...current, phase: 'connecting', info: 'Connecting…', error: '' }))
    let localStream: MediaStream | null = null
    try {
      localStream = await mediaPromise
      const snap = await getDoc(doc(db, 'calls', callId))
      if (!snap.exists() || snap.data().status !== 'ringing') {
        localStream.getTracks().forEach((track) => track.stop())
        phaseRef.current = 'idle'
        live.current.callId = null
        setSession(emptySession)
        return
      }
      const data = snap.data()
      const quality = normalizeVideoQuality(data.videoQuality)
      videoQualityRef.current = quality
      if (cameraOn) await applyVideoQuality(localStream, quality)
      const iceServers = await loadIceServers(callId)
      const peer = createPeer(iceServers)
      live.current.peer = peer
      live.current.media = data.media
      live.current.offerGen = 0
      live.current.answerGen = 0
      peer.attachMedia(localStream, quality, data.media === 'video')
      setSession((current) => ({
        ...current,
        media: data.media,
        localStream,
        micMuted: false,
        cameraOff: data.media === 'video' && !cameraOn,
      }))
      peer.listenLocalCandidates((candidate) => {
        void addOwnerCandidate(callId, candidate).catch((error) => console.error(error))
      })
      listenToCandidates(callId, 'callerCandidates')
      const offer = sessionDescription(data.offer) ?? await waitForCallField(callId, 'offer', 15000)
      live.current.offerGen = Number((await getDoc(doc(db, 'calls', callId))).data()?.offerGen ?? 1)
      const answer = await peer.acceptOffer(offer)
      live.current.answerGen = live.current.offerGen
      await saveAnswer(callId, answer, live.current.answerGen)
      listenToCall(callId)
      presenceStatus.current = 'busy'
      void flushPresence()
      live.current.timer = window.setTimeout(() => {
        if (phaseRef.current === 'connecting') {
          void finishRef.current('ended', 'Call ended')
        }
      }, 25000)
    } catch (error) {
      console.error(error)
      if (!live.current.peer) localStream?.getTracks().forEach((track) => track.stop())
      const failedId = live.current.callId
      live.current.unsubs.forEach((unsub) => unsub())
      live.current.unsubs = []
      live.current.peer?.close()
      live.current.peer = null
      if (failedId) {
        const snap = await getDoc(doc(db, 'calls', failedId)).catch(() => null)
        if (snap?.data()?.status === 'active') {
          await settleCall(failedId, 'ended').catch(() => undefined)
          phaseRef.current = 'idle'
          live.current.callId = null
          live.current.role = null
          presenceStatus.current = 'available'
          void flushPresence()
          setSession({ ...emptySession, error: callError(error) })
          return
        }
      }
      phaseRef.current = 'incoming'
      presenceStatus.current = 'available'
      void flushPresence()
      setSession((current) => ({
        ...current,
        phase: 'incoming',
        localStream: null,
        remoteStream: null,
        info: 'Incoming call',
        error: callError(error),
      }))
    }
  }, [createPeer, flushPresence, listenToCall, listenToCandidates])

  const toggleMic = useCallback(async () => {
    const peer = live.current.peer
    if (!peer || phaseRef.current === 'idle' || phaseRef.current === 'ending' || phaseRef.current === 'incoming') return
    const muted = !micMutedRef.current
    micMutedRef.current = muted
    await peer.setMicrophoneMuted(muted)
    setSession((current) => ({ ...current, micMuted: muted }))
  }, [])

  const toggleCamera = useCallback(async () => {
    if (live.current.media !== 'video') return
    if (phaseRef.current === 'idle' || phaseRef.current === 'ending' || phaseRef.current === 'incoming') return
    const turningOn = cameraOffRef.current
    const cameraPromise = turningOn ? requestCallCamera(videoQualityRef.current) : Promise.resolve(null)
    try {
      const track = await cameraPromise
      const peer = live.current.peer
      if (!peer) {
        track?.stop()
        return
      }
      await peer.setCameraTrack(track)
      cameraOffRef.current = !turningOn
      const localStream = peer?.localStream ?? null
      setSession((current) => ({
        ...current,
        cameraOff: !turningOn,
        localStream: localStream ? new MediaStream(localStream.getTracks()) : current.localStream,
      }))
    } catch (error) {
      console.error(error)
      setSession((current) => ({ ...current, error: callError(error) }))
    }
  }, [])

  const declineCall = useCallback(async () => {
    await finish('declined', 'Call declined')
  }, [finish])

  const hangUp = useCallback(async () => {
    const status = phaseRef.current === 'active' || phaseRef.current === 'connecting' ? 'ended' : 'missed'
    await finish(status, status === 'missed' ? 'No answer' : 'Call ended')
  }, [finish])

  useEffect(() => {
    const unlock = () => unlockRing()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('touchstart', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('touchstart', unlock)
    }
  }, [])

  useEffect(() => {
    if (session.phase !== 'incoming' && session.phase !== 'outgoing') stopRing()
  }, [session.phase])

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      uidRef.current = user && !user.isAnonymous ? user.uid : null
    })
  }, [])

  useEffect(() => {
    let unsubCalls = () => {}
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubCalls()
      unsubCalls = () => {}
      if (!user || user.isAnonymous) return
      const ringing = query(collection(db, 'calls'), where('ownerId', '==', user.uid), where('status', '==', 'ringing'))
      unsubCalls = onSnapshot(ringing, (snap) => {
        if (live.current.role === 'caller') return
        if (phaseRef.current === 'active' || phaseRef.current === 'connecting' || phaseRef.current === 'outgoing' || phaseRef.current === 'ending') {
          return
        }
        if (snap.empty) {
          if (phaseRef.current === 'incoming') {
            phaseRef.current = 'idle'
            live.current.callId = null
            live.current.role = null
            setSession(emptySession)
          }
          return
        }
        const incoming = snap.docs[0]
        const data = incoming.data()
        live.current.callId = incoming.id
        live.current.role = 'owner'
        live.current.media = data.media
        if (phaseRef.current === 'incoming') return
        phaseRef.current = 'incoming'
        startRing('incoming')
        setSession({
          ...emptySession,
          phase: 'incoming',
          callId: incoming.id,
          role: 'owner',
          media: data.media,
          callerName: data.callerName || 'Visitor',
          codeId: typeof data.codeId === 'string' ? data.codeId : '',
          info: 'Incoming call',
        })
      })
    })
    return () => {
      unsubAuth()
      unsubCalls()
    }
  }, [])

  const value: CallContextValue = {
    session,
    startCall,
    answerCall,
    toggleMic,
    toggleCamera,
    declineCall,
    hangUp,
    startPresence,
    stopPresence,
  }

  return (
    <CallContext.Provider value={value}>
      {children}
      <CallStage
        session={session}
        onHangUp={() => void hangUp()}
        onAnswer={(camera) => void answerCall({ camera })}
        onToggleMic={() => void toggleMic()}
        onToggleCamera={() => void toggleCamera()}
        onDecline={() => void declineCall()}
      />
    </CallContext.Provider>
  )
}

export function useCall() {
  const value = useContext(CallContext)
  if (!value) throw new Error('useCall must be used within CallProvider')
  return value
}
