import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { ChatWall } from '../components/ChatWall'
import {
  markOwnerChatRead,
  sendOwnerChat,
  watchChatMessages,
  watchChatThreads,
  type ChatMessage,
  type ChatThread,
} from '../lib/chat'
import { errorMessage } from '../lib/errors'
import { useOwnerPage } from './AppLayout'

export function ChatPage() {
  const { user } = useAuth()
  const { page } = useOwnerPage()
  const [threads, setThreads] = useState<ChatThread[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Chat · Restapod'
  }, [])

  useEffect(() => {
    if (!page) return
    return watchChatThreads(page.id, setThreads)
  }, [page])

  useEffect(() => {
    if (!page || !selectedId) {
      setMessages([])
      return
    }
    void markOwnerChatRead(page.id, selectedId).catch((caught) => setError(errorMessage(caught)))
    return watchChatMessages(page.id, selectedId, setMessages)
  }, [page, selectedId])

  const selected = threads.find((thread) => thread.id === selectedId) ?? null
  const visible = threads.filter((thread) => thread.lastText)

  return (
    <div data-testid="owner-chat">
      <h1 className={`mb-4 font-display text-4xl text-stone-50 sm:mb-5 sm:text-5xl ${selected ? 'hidden lg:block' : ''}`}>Chat</h1>
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <ul className={`flex flex-col gap-2 ${selected ? 'hidden lg:flex' : ''}`}>
          {visible.length === 0 && <li className="text-stone-300">No conversations yet.</li>}
          {visible.map((thread) => (
            <li key={thread.id}>
              <button
                type="button"
                data-testid="chat-thread"
                onClick={() => {
                  setError('')
                  setSelectedId(thread.id)
                }}
                className={`w-full rounded-2xl px-4 py-3 text-left ${selectedId === thread.id ? 'bg-stone-100 text-stone-950' : 'bg-stone-900 text-stone-100'}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-medium">{thread.visitorName}</span>
                  {thread.ownerUnread && <span className="size-2 rounded-full bg-orange-500" aria-label="Unread" />}
                </span>
                <span className="mt-1 block truncate text-sm opacity-70">{thread.codeId ? `${thread.codeId} · ` : ''}{thread.lastText}</span>
              </button>
            </li>
          ))}
        </ul>
        {selected && page && user ? (
          <ChatWall
            title={selected.visitorName}
            subtitle={selected.codeId ? selected.codeId : 'Visitor conversation'}
            messages={messages}
            self="owner"
            error={error}
            onBack={() => setSelectedId(null)}
            onSend={async (text) => {
              setError('')
              try {
                await sendOwnerChat(page.id, selected.id, user.uid, text)
              } catch (caught) {
                setError(errorMessage(caught))
                throw caught
              }
            }}
          />
        ) : (
          <p className="hidden text-stone-400 lg:block">Choose a conversation.</p>
        )}
      </div>
    </div>
  )
}
