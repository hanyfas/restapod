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
  updateDoc,
  where,
} from 'firebase/firestore'
import { CallStage } from '../components/CallStage'
import { auth, db } from '../lib/firebase'
import { errorMessage } from '../lib/errors'
import { startRing, stopRing, unlockRing } from '../lib/ring'
import { settleCall } from '../lib/calls'
import { MediaCall } from '../lib/media-call'
import { normalizeVideoQuality, type CallMedia, type CallStatus, type VideoQuality } from '../lib/types'

type Phase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ending'

export interface CallSession {
  phase: Phase
  callId: string | null
  role: 'caller' | 'owner' | null
  media: CallMedia
  callerName: string
  localStream: MediaStream | null
  remoteStream: MediaStream | null
  micMuted: boolean
  cameraOff: boolean
  info: string
  error: string
}

interface Live {
  peer: MediaCall | null
  callId: string | null
  role: 'caller' | 'owner' | null
  media: CallMedia
  unsubs: Array<() => void>
  timer: number
}

interface StartCallInput {
  pageId: string
  ownerId: string
  media: CallMedia
  videoQuality: VideoQuality
  callerName: string
}

interface CallContextValue {
  session: CallSession
  startCall: (input: StartCallInput) => Promise<void>
  answerCall: (options?: { camera?: boolean }) => Promise<void>
  toggleMic: () => Promise<void>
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
  })
  const uidRef = useRef<string | null>(null)
  const presencePage = useRef<string | null>(null)
  const presenceStatus = useRef<'available' | 'busy' | 'offline'>('available')
  const presenceTimer = useRef(0)
  const presenceGen = useRef(0)
  const finishRef = useRef<(status: 'ended' | 'missed' | 'declined', info: string) => Promise<void>>(async () => {})
  const sessionCallId = useRef<string | null>(null)
  const micMutedRef = useRef(false)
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

  const createPeer = useCallback(() => {
    return new MediaCall(
      (stream) => {
        const linked = stream.getTracks().length > 0
        if (linked) {
          phaseRef.current = 'active'
          window.clearTimeout(live.current.timer)
        }
        setSession((current) => ({
          ...current,
          remoteStream: stream,
          ...(linked ? { phase: 'active' as const, info: 'Connected' } : {}),
        }))
      },
      () => {
        void finishRef.current('ended', 'Call ended')
      },
    )
  }, [])

  const listenToCall = useCallback((callId: string) => {
    const unsub = onSnapshot(doc(db, 'calls', callId), (snap) => {
      const data = snap.data()
      if (!data || phaseRef.current === 'ending' || phaseRef.current === 'idle') return
      const status = String(data.status) as CallStatus
      if (status === 'active') {
        phaseRef.current = 'active'
        setSession((current) => ({
          ...current,
          phase: 'active',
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
    async ({ pageId, ownerId, media, videoQuality, callerName }: StartCallInput) => {
      if (phaseRef.current !== 'idle') return
      const user = auth.currentUser
      if (!user) {
        setSession({ ...emptySession, error: 'Still connecting. Try again.' })
        return
      }
      phaseRef.current = 'outgoing'
      micMutedRef.current = false
      unlockRing()
      startRing('outgoing')
      live.current.role = 'caller'
      live.current.media = media
      setSession({
        ...emptySession,
        phase: 'outgoing',
        role: 'caller',
        media,
        callerName,
        info: 'Calling…',
      })
      try {
        const peer = createPeer()
        live.current.peer = peer
        const callRef = doc(collection(db, 'calls'))
        live.current.callId = callRef.id
        const localStream = await peer.openMedia(media === 'video', videoQuality)
        setSession((current) => ({ ...current, localStream }))
        await setDoc(callRef, {
          pageId,
          ownerId,
          callerId: user.uid,
          callerName,
          media,
          videoQuality,
          status: 'ringing',
          inboxLogged: false,
          createdAt: serverTimestamp(),
        })
        listenToCall(callRef.id)
        setSession((current) => ({ ...current, callId: callRef.id }))
        live.current.timer = window.setTimeout(() => {
          if (phaseRef.current === 'outgoing' || phaseRef.current === 'connecting') {
            void finishRef.current('missed', 'No answer')
          }
        }, 45000)
        await peer.join(callRef.id)
      } catch (error) {
        console.error(error)
        stopRing()
        const callId = live.current.callId
        releasePeer()
        if (callId) void settleCall(callId, 'ended').catch(() => undefined)
        phaseRef.current = 'idle'
        live.current.role = null
        setSession({ ...emptySession, error: callError(error) })
      }
    },
    [createPeer, listenToCall, releasePeer],
  )

  const answerCall = useCallback(async (options?: { camera?: boolean }) => {
    const callId = live.current.callId
    if (!callId || phaseRef.current !== 'incoming') return
    const withCamera = options?.camera !== false
    micMutedRef.current = false
    phaseRef.current = 'connecting'
    setSession((current) => ({ ...current, phase: 'connecting', info: 'Connecting…', error: '' }))
    try {
      const snap = await getDoc(doc(db, 'calls', callId))
      if (!snap.exists() || snap.data().status !== 'ringing') {
        phaseRef.current = 'idle'
        live.current.callId = null
        setSession(emptySession)
        return
      }
      const data = snap.data()
      const peer = createPeer()
      live.current.peer = peer
      live.current.media = data.media
      const cameraOn = data.media === 'video' && withCamera
      const localStream = await peer.openMedia(cameraOn, normalizeVideoQuality(data.videoQuality))
      setSession((current) => ({
        ...current,
        media: data.media,
        localStream,
        micMuted: false,
        cameraOff: data.media === 'video' && !cameraOn,
      }))
      await updateDoc(doc(db, 'calls', callId), { status: 'active' })
      listenToCall(callId)
      presenceStatus.current = 'busy'
      void flushPresence()
      await peer.join(callId)
    } catch (error) {
      console.error(error)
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
  }, [createPeer, flushPresence, listenToCall])

  const toggleMic = useCallback(async () => {
    const peer = live.current.peer
    if (!peer || phaseRef.current === 'idle' || phaseRef.current === 'ending' || phaseRef.current === 'incoming') return
    const muted = !micMutedRef.current
    micMutedRef.current = muted
    await peer.setMicrophoneMuted(muted)
    setSession((current) => ({ ...current, micMuted: muted }))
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
