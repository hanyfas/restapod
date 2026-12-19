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
      <h1 className="mb-5 font-display text-5xl text-stone-50">Inbox</h1>
      {items.length === 0 && <p className="text-stone-300">Nothing has arrived yet.</p>}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-[1.5rem] bg-stone-900 p-5 text-stone-100" data-testid="inbox-item">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-stone-400">{item.callerName} · {labelFor(item.type)}</p>
                {item.text && <p className="mt-2 whitespace-pre-wrap">{item.text}</p>}
                {item.command && <p className="mt-2 text-sm text-orange-200">Command: {item.command}</p>}
              </div>
              {!item.read && (
                <button
                  type="button"
                  className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-950"
                  onClick={() => void updateDoc(doc(db, 'pages', user!.uid, 'inbox', item.id), { read: true })}
                >
                  Mark read
                </button>
              )}
            </div>
            {item.type === 'photo' && item.mediaUrl && <img src={item.mediaUrl} alt="" className="mt-3 max-h-80 rounded-2xl object-cover" />}
            {item.type === 'video' && item.mediaUrl && <video src={item.mediaUrl} controls className="mt-3 max-h-80 w-full rounded-2xl" />}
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
    case 'call':
      return 'Call'
    case 'command':
      return 'Switch'
  }
}
