import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { ChatMessage } from '../lib/chat'

interface ChatWallProps {
  title: string
  subtitle: string
  messages: ChatMessage[]
  self: 'visitor' | 'owner'
  error: string
  onSend: (text: string) => Promise<void>
  onBack?: () => void
  fill?: boolean
}

function timeLabel(message: ChatMessage) {
  const date = message.createdAt?.toDate?.()
  if (!date) return ''
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export function ChatWall({ title, subtitle, messages, self, error, onSend, onBack, fill }: ChatWallProps) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const body = text.trim()
    if (!body || busy) return
    setBusy(true)
    try {
      await onSend(body)
      setText('')
    } catch {
      // The parent shows the error.
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={`flex flex-col overflow-hidden bg-stone-900 text-stone-50 ${fill ? 'h-full rounded-none sm:rounded-[1.5rem]' : 'h-[min(720px,calc(100dvh-8.5rem))] rounded-[1.5rem] lg:h-[min(720px,calc(100dvh-9rem))]'}`} data-testid="chat-wall">
      <header className="flex items-center gap-3 border-b border-stone-800 px-4 py-3">
        {onBack && (
          <button type="button" className="rounded-full bg-stone-800 px-3 py-1 text-sm" onClick={onBack}>
            Back
          </button>
        )}
        <div className="min-w-0">
          <h2 className="truncate font-medium">{title}</h2>
          <p className="truncate text-xs text-stone-400">{subtitle}</p>
        </div>
      </header>
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {messages.length === 0 && <p className="text-center text-sm text-stone-400">No messages yet. Say hello.</p>}
        {messages.map((message) => {
          const mine = message.from === self
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-orange-700 text-white' : 'bg-stone-800 text-stone-100'}`}>
                <p className="whitespace-pre-wrap">{message.text}</p>
                <p className={`mt-1 text-[11px] ${mine ? 'text-orange-100' : 'text-stone-400'}`}>{timeLabel(message)}</p>
              </div>
            </div>
          )
        })}
        <div ref={endRef} />
      </div>
      {error && <p className="px-4 text-sm text-red-300" role="alert">{error}</p>}
      <form className="flex gap-2 border-t border-stone-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onSubmit={(event) => void submit(event)}>
        <input
          value={text}
          data-testid="chat-input"
          onChange={(event) => setText(event.target.value)}
          placeholder="Message"
          className="min-w-0 flex-1 rounded-full bg-stone-950 px-4 py-3 text-sm text-stone-50 outline-none"
        />
        <button type="submit" disabled={busy} data-testid="chat-send" className="rounded-full bg-orange-700 px-4 py-2 text-sm text-white disabled:opacity-60">
          Send
        </button>
      </form>
    </section>
  )
}
