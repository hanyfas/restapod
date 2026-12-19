import type { Widget, WidgetType } from './types'

export interface WidgetKind {
  type: WidgetType
  label: string
  hint: string
}

export const widgetCatalog: WidgetKind[] = [
  { type: 'audio_call', label: 'Audio call', hint: 'Start a voice call' },
  { type: 'video_call', label: 'Video call', hint: 'Start a video call' },
  { type: 'message', label: 'Leave a message', hint: 'Write a note' },
  { type: 'whatsapp', label: 'WhatsApp', hint: 'Open a WhatsApp chat' },
  { type: 'photo', label: 'Send a photo', hint: 'Upload a picture' },
  { type: 'video', label: 'Send a video', hint: 'Upload a video' },
  { type: 'voice', label: 'Send a voice message', hint: 'Record a short voice note' },
  { type: 'cloud_command', label: 'Switch', hint: 'Send a cloud command' },
  { type: 'chat', label: 'Chat', hint: 'Open a live conversation' },
]

export function defaultWidgets(): Widget[] {
  return [
    widget('audio_call', 'Audio call', 0),
    widget('video_call', 'Video call', 1),
    widget('message', 'Leave a message', 2),
    widget('photo', 'Send a photo', 3),
    widget('video', 'Send a video', 4),
  ]
}

export function createWidget(type: WidgetType, order: number): Widget {
  const kind = widgetCatalog.find((item) => item.type === type)
  return widget(type, kind?.label ?? 'Widget', order)
}

function widget(type: WidgetType, label: string, order: number): Widget {
  return {
    id: crypto.randomUUID(),
    type,
    label,
    order,
    config: type === 'whatsapp' ? { phone: '', prefill: '' } : type === 'cloud_command' ? { command: '' } : {},
  }
}

export function sortWidgets(widgets: Widget[]): Widget[] {
  return [...widgets].sort((a, b) => a.order - b.order)
}

export function moveWidget(widgets: Widget[], id: string, direction: -1 | 1): Widget[] {
  const sorted = sortWidgets(widgets)
  const index = sorted.findIndex((item) => item.id === id)
  const next = index + direction
  if (index < 0 || next < 0 || next >= sorted.length) return sorted
  const copy = [...sorted]
  const [item] = copy.splice(index, 1)
  copy.splice(next, 0, item)
  return copy.map((entry, order) => ({ ...entry, order }))
}

const commandPattern = /^[a-z][a-z0-9_-]{0,39}$/

export function commandKey(widget: Widget): string {
  return (widget.config.command ?? '').trim().toLowerCase()
}

export function buildAllowedCommands(widgets: Widget[]): Record<string, string> {
  const allowed: Record<string, string> = {}
  for (const widget of sortWidgets(widgets)) {
    if (widget.type !== 'cloud_command') continue
    const key = commandKey(widget)
    if (!commandPattern.test(key)) {
      throw new Error(`Use a command key like open_door for “${widget.label}”.`)
    }
    if (allowed[key]) {
      throw new Error(`Command “${key}” is used more than once.`)
    }
    allowed[key] = widget.id
  }
  return allowed
}

export function validateWidgets(widgets: Widget[]): void {
  buildAllowedCommands(widgets)
  for (const widget of widgets) {
    if (!widget.label.trim()) throw new Error('Every widget needs a label.')
    if (widget.label.trim().length > 40) throw new Error('Widget labels must be 40 characters or fewer.')
    if (widget.type === 'whatsapp') {
      const digits = (widget.config.phone ?? '').replace(/\D/g, '')
      if (digits.length < 8 || digits.length > 15) {
        throw new Error(`Add a country code and number for “${widget.label}”.`)
      }
    }
  }
}

export function whatsAppUrl(widget: Widget): string | null {
  const digits = (widget.config.phone ?? '').replace(/\D/g, '')
  if (digits.length < 8) return null
  const text = widget.config.prefill?.trim()
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`
}
