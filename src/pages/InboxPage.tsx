import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore'
import { useAuth } from '../auth/AuthProvider'
import { db } from '../lib/firebase'
import type { InboxItem } from '../lib/types'

export function InboxPage() {
  const { user } = useAuth()
  const [items, setItems] = useState<InboxItem[]>([])

  useEffect(() => {
    document.title = 'Inbox · Restapod'
  }, [])

  useEffect(() => {
    if (!user) return
    const inbox = query(collection(db, 'pages', user.uid, 'inbox'), orderBy('createdAt', 'desc'))
    return onSnapshot(inbox, (snap) => {
      setItems(snap.docs.map((item) => ({ id: item.id, ...item.data() }) as InboxItem))
    })
  }, [user])

  return (
    <div data-testid="inbox">
      <h1 className="mb-4 font-display text-4xl text-stone-50 sm:mb-5 sm:text-5xl">Inbox</h1>
      {items.length === 0 && <p className="text-stone-300">Nothing has arrived yet.</p>}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-[1.5rem] bg-stone-900 p-4 text-stone-100 sm:p-5" data-testid="inbox-item">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-stone-400">{item.callerName} · {labelFor(item.type)}{item.codeId ? ` · ${item.codeId}` : ''}</p>
                {item.text && <p className="mt-2 whitespace-pre-wrap break-words">{item.text}</p>}
                {item.command && <p className="mt-2 text-sm text-orange-200">Command: {item.command}</p>}
              </div>
              {!item.read && (
                <button
                  type="button"
                  className="self-start rounded-full bg-stone-100 px-3 py-2 text-xs text-stone-950"
                  onClick={() => void updateDoc(doc(db, 'pages', user!.uid, 'inbox', item.id), { read: true })}
                >
                  Mark read
                </button>
              )}
            </div>
            {item.type === 'photo' && item.mediaUrl && <img src={item.mediaUrl} alt="" className="mt-3 max-h-80 w-full rounded-2xl object-cover" />}
            {item.type === 'video' && item.mediaUrl && <video src={item.mediaUrl} controls className="mt-3 max-h-80 w-full rounded-2xl" />}
            {item.type === 'voice' && item.mediaUrl && <audio src={item.mediaUrl} controls className="mt-3 w-full" data-testid="inbox-voice" />}
          </li>
        ))}
      </ul>
    </div>
  )
}

function labelFor(type: InboxItem['type']) {
  switch (type) {
    case 'text':
      return 'Message'
    case 'photo':
      return 'Photo'
    case 'video':
      return 'Video'
    case 'voice':
      return 'Voice message'
    case 'call':
      return 'Call'
    case 'command':
      return 'Switch'
  }
}
