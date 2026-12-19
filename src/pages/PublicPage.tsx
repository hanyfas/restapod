import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { useCall } from '../call/CallProvider'
import { ChatWall } from '../components/ChatWall'
import { PageCanvas } from '../components/PageCanvas'
import { VoiceRecorder } from '../components/VoiceRecorder'
import { markVisitorChatRead, sendVisitorChat, watchChatMessages, type ChatMessage } from '../lib/chat'
import { auth, db } from '../lib/firebase'
import { errorMessage, isOwnerReachable } from '../lib/errors'
import { sendCloudCommand, sendMediaMessage, sendTextMessage } from '../lib/inbox'
import { uploadInboxMedia } from '../lib/media'
import { getPublishedPage } from '../lib/pages'
import type { PageRecord, Widget } from '../lib/types'
import { publicPagePath, readCodeIdentifier } from '../lib/subqr'
import { commandKey } from '../lib/widgets'

type Dialog =
  | { kind: 'message'; widget: Widget }
  | { kind: 'photo'; widget: Widget }
  | { kind: 'video'; widget: Widget }
  | { kind: 'voice'; widget: Widget }
  | { kind: 'command'; widget: Widget }

export function PublicPage() {
  const { slug = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const codeIdentifier = readCodeIdentifier(location.search)
  const { startCall } = useCall()
  const [page, setPage] = useState<PageRecord | null>(null)
  const [missing, setMissing] = useState(false)
  const [callerName, setCallerName] = useState(() => sessionStorage.getItem('restapod.callerName') ?? '')
  const [nameAlert, setNameAlert] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const [ready, setReady] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatError, setChatError] = useState('')
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [presence, setPresence] = useState<{ status: string; seen: number } | null>(null)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    return onAuthStateChanged(auth, (user) => {
      if (user) {
        setReady(true)
        return
      }
      void signInAnonymously(auth).catch((caught) => setError(errorMessage(caught)))
    })
  }, [])

  useEffect(() => {
    let ignore = false
    setMissing(false)
    setPage(null)
    getPublishedPage(slug).then((next) => {
      if (ignore) return
      if (!next) setMissing(true)
      else setPage(next)
    })
    return () => {
      ignore = true
    }
  }, [slug])

  useEffect(() => {
    if (!page) return
    document.title = `${page.title} · Restapod`
    return onSnapshot(doc(db, 'presence', page.ownerId), (snap) => {
      const data = snap.data()
      setPresence({
        status: String(data?.status ?? 'offline'),
        seen: typeof data?.lastSeen?.toMillis === 'function' ? data.lastSeen.toMillis() : 0,
      })
    })
  }, [page])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5000)
    return () => window.clearInterval(timer)
  }, [])

  const reachable = isOwnerReachable(presence?.status, presence?.seen, now)
  const presenceLabel = presence?.status === 'busy' ? 'On a call' : reachable ? 'Online' : 'Away'

  function rememberName() {
    const name = callerName.trim()
    if (!name) {
      setNameAlert(true)
      setNotice('')
      nameRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      nameRef.current?.focus()
      return null
    }
    setNameAlert(false)
    sessionStorage.setItem('restapod.callerName', name)
    return name
  }

  function onWidget(widget: Widget) {
    setError('')
    setNotice('')
    if (widget.type === 'audio_call' || widget.type === 'video_call') {
      const name = rememberName()
      if (!name || !page) return
      if (!reachable) {
        setNotice(presenceLabel === 'On a call' ? 'They are on a call. Leave a message instead.' : 'They are away right now. Leave a message instead.')
        return
      }
      void startCall({
        pageId: page.id,
        ownerId: page.ownerId,
        media: widget.type === 'video_call' ? 'video' : 'audio',
        videoQuality: page.videoQuality,
        callerName: name,
        codeId: codeIdentifier,
      })
      return
    }
    if (widget.type === 'chat') {
      if (!rememberName()) return
      if (!ready || !auth.currentUser) {
        setNotice('Still connecting. Try again.')
        return
      }
      setChatError('')
      setChatOpen(true)
      return
    }
    if (widget.type === 'whatsapp') {
      setNotice('WhatsApp is not set up on this page yet.')
      return
    }
    if (widget.type === 'images') {
      navigate(publicPagePath(slug, codeIdentifier, `images/${widget.id}`))
      return
    }
    if (widget.type === 'pdf') {
      navigate(publicPagePath(slug, codeIdentifier, `pdf/${widget.id}`))
      return
    }
    if (!rememberName()) return
    setText('')
    setFile(null)
    if (widget.type === 'message') setDialog({ kind: 'message', widget })
    if (widget.type === 'photo') setDialog({ kind: 'photo', widget })
    if (widget.type === 'video') setDialog({ kind: 'video', widget })
    if (widget.type === 'voice') setDialog({ kind: 'voice', widget })
    if (widget.type === 'cloud_command') {
      if (!commandKey(widget)) {
        setNotice('This switch is not set up yet.')
        return
      }
      setDialog({ kind: 'command', widget })
    }
  }

  async function submit() {
    if (!page || !dialog) return
    const name = rememberName()
    const user = auth.currentUser
    if (!name || !user) return
    setBusy(true)
    setError('')
    try {
      const note = { pageId: page.id, callerId: user.uid, callerName: name, codeId: codeIdentifier }
      if (dialog.kind === 'message') {
        const body = text.trim()
        if (!body) throw new Error('Write a message first.')
        await sendTextMessage(note, body)
        setNotice('Message sent.')
      }
      if (dialog.kind === 'photo' || dialog.kind === 'video' || dialog.kind === 'voice') {
        if (!file) throw new Error(dialog.kind === 'voice' ? 'Record a voice message first.' : 'Choose a file first.')
        const media = await uploadInboxMedia(page.id, user.uid, file, dialog.kind)
        await sendMediaMessage(note, dialog.kind, media, text.trim())
        setNotice(dialog.kind === 'photo' ? 'Photo sent.' : dialog.kind === 'voice' ? 'Voice message sent.' : 'Video sent.')
      }
      if (dialog.kind === 'command') {
        const command = commandKey(dialog.widget)
        await sendCloudCommand(note, dialog.widget.id, command)
        setNotice('Command sent.')
      }
      setDialog(null)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!chatOpen || !page || !auth.currentUser) return
    const visitorId = auth.currentUser.uid
    void markVisitorChatRead(page.id, visitorId).catch(() => undefined)
    return watchChatMessages(page.id, visitorId, setChatMessages)
  }, [chatOpen, page])

  if (missing) {
    return <main className="grid min-h-screen place-items-center px-6 text-stone-200">This page is not available.</main>
  }
  if (!page) {
    return <main className="grid min-h-screen place-items-center px-6 text-stone-300">Opening page…</main>
  }

  return (
    <main className="min-h-dvh sm:px-4 sm:py-8" data-testid="public-page">
      <PageCanvas
        title={page.title}
        greeting={page.greeting}
        avatarUrl={page.avatarUrl}
        theme={page.theme}
        widgets={page.widgets}
        mode="live"
        presenceLabel={presenceLabel}
        codeIdentifier={codeIdentifier}
        onWidget={onWidget}
      >
        <label className="block text-sm">
          Your name
          <input
            ref={nameRef}
            value={callerName}
            data-testid="caller-name"
            onChange={(event) => {
              setCallerName(event.target.value)
              if (event.target.value.trim()) setNameAlert(false)
            }}
            className={`mt-1 w-full rounded-2xl border bg-white/80 px-4 py-3 text-stone-950 ${nameAlert ? 'border-red-600' : 'border-black/10'}`}
            placeholder="So they know who stopped by"
          />
        </label>
        {nameAlert && (
          <p className="rounded-2xl bg-red-700 px-4 py-3 text-sm text-white" role="alert" data-testid="name-alert">
            Enter your name to communicate.
          </p>
        )}
      </PageCanvas>
      {notice && <p className="mx-auto mt-4 max-w-[390px] px-4 text-center text-sm text-stone-200 sm:px-0" data-testid="page-notice" role="status">{notice}</p>}
      {error && <p className="mx-auto mt-4 max-w-[390px] px-4 text-center text-sm text-red-300 sm:px-0" role="alert">{error}</p>}
      {!ready && <p className="mt-3 px-4 text-center text-xs text-stone-500">Connecting…</p>}
      {chatOpen && page && (
        <div className="fixed inset-0 z-30 bg-stone-950 sm:grid sm:place-items-center sm:p-4">
          <div className="mx-auto h-full w-full max-w-md sm:h-[min(720px,calc(100vh-2rem))]">
            <ChatWall
              title={page.title}
              subtitle="Chat"
              messages={chatMessages}
              self="visitor"
              error={chatError}
              fill
              onBack={() => setChatOpen(false)}
              onSend={async (body) => {
                const name = rememberName()
                const user = auth.currentUser
                if (!name || !user) throw new Error('Add your name first.')
                setChatError('')
                try {
                  await sendVisitorChat(page.id, user.uid, name, body, codeIdentifier)
                } catch (caught) {
                  setChatError(errorMessage(caught))
                  throw caught
                }
              }}
            />
          </div>
        </div>
      )}
      {dialog && (
        <div className="fixed inset-0 z-30 grid place-items-end bg-stone-950/50 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:place-items-center sm:p-4">
          <div className="max-h-[min(90dvh,720px)] w-full max-w-md overflow-y-auto rounded-[1.5rem] bg-stone-100 p-5 text-stone-950" role="dialog">
            <h2 className="font-display text-3xl">{dialog.widget.label}</h2>
            {dialog.kind === 'command' ? (
              <p className="mt-2 text-sm text-stone-600">This sends “{commandKey(dialog.widget)}” to the cloud for a future door or switch.</p>
            ) : dialog.kind === 'voice' ? (
              <VoiceRecorder onChange={setFile} />
            ) : (
              <textarea value={text} data-testid="composer-text" onChange={(event) => setText(event.target.value)} placeholder={dialog.kind === 'message' ? 'Write a message' : 'Add a note (optional)'} className="mt-3 min-h-28 w-full rounded-2xl bg-white px-4 py-3" />
            )}
            {dialog.kind === 'voice' && (
              <textarea value={text} data-testid="composer-text" onChange={(event) => setText(event.target.value)} placeholder="Add a note (optional)" className="mt-3 min-h-20 w-full rounded-2xl bg-white px-4 py-3" />
            )}
            {(dialog.kind === 'photo' || dialog.kind === 'video') && (
              <input
                type="file"
                accept={dialog.kind === 'photo' ? 'image/*' : 'video/*'}
                data-testid="media-file"
                className="mt-3 block w-full text-sm"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="rounded-full px-4 py-2" onClick={() => setDialog(null)}>Cancel</button>
              <button type="button" disabled={busy} data-testid={dialog.kind === 'command' ? 'command-confirm' : 'composer-send'} className="rounded-full bg-orange-700 px-4 py-2 text-white disabled:opacity-60" onClick={() => void submit()}>
                {dialog.kind === 'command' ? 'Send command' : 'Send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
