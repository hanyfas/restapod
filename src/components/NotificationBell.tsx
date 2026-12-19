import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell } from 'lucide-react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { watchChatThreads } from '../lib/chat'
import { errorMessage } from '../lib/errors'
import { markAllNotificationsRead } from '../lib/notifications'
import { playMessageSound } from '../lib/ring'

interface Notice {
  id: string
  text: string
  href: string
}

export function NotificationBell({ pageId, ownerId }: { pageId: string; ownerId: string }) {
  const [open, setOpen] = useState(false)
  const [inbox, setInbox] = useState<Notice[]>([])
  const [chats, setChats] = useState<Notice[]>([])
  const [calls, setCalls] = useState<Notice[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const seenNotices = useRef<Set<string> | null>(null)

  useEffect(() => {
    const unread = query(collection(db, 'pages', pageId, 'inbox'), where('read', '==', false))
    return onSnapshot(unread, (snap) => {
      setInbox(
        snap.docs.map((item) => ({
          id: item.id,
          text: `${item.data().callerName || 'Visitor'}: ${item.data().text || labelFor(String(item.data().type))}`,
          href: '/app/inbox',
        })),
      )
    })
  }, [pageId])

  useEffect(() => {
    return watchChatThreads(pageId, (threads) => {
      setChats(
        threads
          .filter((thread) => thread.ownerUnread && thread.lastText)
          .map((thread) => ({
            id: thread.id,
            text: `${thread.visitorName}: ${thread.lastText}`,
            href: '/app/chat',
          })),
      )
    })
  }, [pageId])

  useEffect(() => {
    const ringing = query(collection(db, 'calls'), where('ownerId', '==', ownerId), where('status', '==', 'ringing'))
    return onSnapshot(ringing, (snap) => {
      setCalls(
        snap.docs.map((item) => ({
          id: item.id,
          text: `${item.data().callerName || 'Visitor'}${item.data().codeId ? ` · ${item.data().codeId}` : ''} is calling`,
          href: '/app',
        })),
      )
    })
  }, [ownerId])

  const notices = [...calls, ...chats, ...inbox]
  const count = notices.length
  const canReadAll = inbox.length + chats.length > 0

  useEffect(() => {
    const ids = [
      ...inbox.map((item) => `inbox-${item.id}`),
      ...chats.map((item) => `chat-${item.id}`),
    ]
    if (!seenNotices.current) {
      seenNotices.current = new Set(ids)
      return
    }
    const arrived = ids.some((id) => !seenNotices.current?.has(id))
    ids.forEach((id) => seenNotices.current?.add(id))
    if (arrived) playMessageSound()
  }, [inbox, chats])

  async function readAll() {
    setBusy(true)
    setError('')
    try {
      await markAllNotificationsRead(pageId)
    } catch (caught) {
      setError(errorMessage(caught, 'Could not mark notifications as read.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        data-testid="notification-bell"
        aria-label={count ? `${count} new notifications` : 'Notifications'}
        className="relative rounded-full p-2 text-stone-200"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={20} />
        {count > 0 && (
          <span data-testid="notification-count" className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-orange-600 px-1 text-[11px] font-semibold text-white">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-2xl bg-stone-900 p-3 text-sm text-stone-100 shadow-2xl" data-testid="notification-panel">
          <div className="mb-1 flex items-center justify-between gap-2 px-2">
            <p className="text-stone-300">Notifications</p>
            {canReadAll && (
              <button
                type="button"
                data-testid="read-all-notifications"
                className="rounded-full px-2 py-1 text-xs text-orange-200 disabled:opacity-60"
                disabled={busy}
                onClick={() => void readAll()}
              >
                {busy ? 'Reading…' : 'Read all'}
              </button>
            )}
          </div>
          {error && <p className="px-2 py-1 text-red-300" role="alert">{error}</p>}
          {notices.length === 0 && <p className="px-2 py-2 text-stone-400">No new notifications.</p>}
          <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
            {notices.map((notice) => (
              <li key={`${notice.href}-${notice.id}`}>
                <Link
                  to={notice.href}
                  className="block truncate rounded-xl px-3 py-2 hover:bg-stone-800"
                  onClick={() => setOpen(false)}
                >
                  {notice.text}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function labelFor(type: string) {
  if (type === 'photo') return 'Photo'
  if (type === 'video') return 'Video'
  if (type === 'voice') return 'Voice message'
  if (type === 'call') return 'Call'
  if (type === 'command') return 'Switch'
  return 'Message'
}
