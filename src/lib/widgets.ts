import type { MenuCategory, MenuItem, Widget, WidgetType } from './types'
import { maxTextLength, widgetTextPlain } from './text'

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
  { type: 'images', label: 'Images', hint: 'Show a photo slider' },
  { type: 'pdf', label: 'PDF', hint: 'Show a PDF document' },
  { type: 'menu', label: 'Menu', hint: 'Show a categorized menu' },
  { type: 'text', label: 'Text', hint: 'Show formatted text' },
  { type: 'data', label: 'Data', hint: 'Show scanned page data' },
]

export const maxGalleryImages = 12
export const maxPdfPages = 30
export const maxMenuCategories = 20
export const maxMenuItems = 80
export const maxPageWidgets = 23

export const repeatableWidgetTypes = new Set(['images', 'pdf', 'menu', 'text'])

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
    config:
      type === 'whatsapp'
        ? { phone: '', prefill: '' }
        : type === 'cloud_command'
          ? { command: '' }
          : type === 'images'
            ? { images: [], display: 'inline', fit: 'fill', autoSlide: false, slideSeconds: 5, slideEffect: 'cut' }
            : type === 'pdf'
              ? { pdfUrl: '', pdfPath: '', pages: [], display: 'inline' }
              : type === 'menu'
                ? { currency: 'AED', categories: [], items: [] }
                : type === 'text'
                  ? { textHtml: '', textFont: 'outfit', textSize: 'md', textAlign: 'left', color: '' }
                  : type === 'data'
                    ? { dataSource: 'code' }
                    : {},
  }
}

export function sortWidgets(widgets: Widget[]): Widget[] {
  return [...widgets].sort((a, b) => a.order - b.order)
}

export function widgetHidden(widget: Widget | null | undefined): boolean {
  return widget?.hidden === true
}

export function cloneWidget(source: Widget, order: number): Widget {
  return {
    ...source,
    id: crypto.randomUUID(),
    order,
    hidden: false,
    config: structuredClone(source.config),
  }
}

export function visibleWidgets(widgets: Widget[]): Widget[] {
  return sortWidgets(widgets).filter((widget) => !widgetHidden(widget))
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

export function widgetImages(widget: Widget): string[] {
  if (!Array.isArray(widget.config.images)) return []
  return widget.config.images.map((url) => url.trim()).filter(Boolean).slice(0, maxGalleryImages)
}

export function galleryWidget(widgets: Widget[], id?: string): Widget | null {
  const galleries = sortWidgets(widgets).filter((widget) => widget.type === 'images' && !widgetHidden(widget))
  if (id) return galleries.find((widget) => widget.id === id) ?? null
  return galleries[0] ?? null
}

export function galleryDisplay(widget: Widget | null | undefined): 'inline' | 'page' {
  return widget?.config.display === 'page' ? 'page' : 'inline'
}

export function galleryFit(widget: Widget | null | undefined): 'fit' | 'fill' | 'stretch' {
  if (widget?.config.fit === 'fit' || widget?.config.fit === 'stretch') return widget.config.fit
  return 'fill'
}

export function galleryFitClass(fit: 'fit' | 'fill' | 'stretch'): string {
  if (fit === 'fit') return 'object-contain'
  if (fit === 'stretch') return 'object-fill'
  return 'object-cover'
}

export const gallerySlideOptions = [3, 5, 8, 10] as const

export function galleryAutoSlide(widget: Widget | null | undefined): boolean {
  return widget?.config.autoSlide === true
}

export function gallerySlideSeconds(widget: Widget | null | undefined): 3 | 5 | 8 | 10 {
  const value = widget?.config.slideSeconds
  if (value === 3 || value === 8 || value === 10) return value
  return 5
}

export function gallerySlideEffect(widget: Widget | null | undefined): 'cut' | 'push' {
  return widget?.config.slideEffect === 'push' ? 'push' : 'cut'
}

export function pdfWidget(widgets: Widget[], id?: string): Widget | null {
  const pdfs = sortWidgets(widgets).filter((widget) => widget.type === 'pdf' && !widgetHidden(widget))
  if (id) return pdfs.find((widget) => widget.id === id) ?? null
  return pdfs[0] ?? null
}

export function widgetPdfUrl(widget: Widget | null | undefined): string {
  return widget?.config.pdfUrl?.trim() ?? ''
}

export function widgetPdfPath(widget: Widget | null | undefined): string {
  return widget?.config.pdfPath?.trim() ?? ''
}

export function widgetPdfPages(widget: Widget | null | undefined): string[] {
  if (!Array.isArray(widget?.config.pages)) return []
  return widget.config.pages.map((url) => url.trim()).filter(Boolean).slice(0, maxPdfPages)
}

export function menuWidget(widgets: Widget[]): Widget | null {
  return sortWidgets(widgets).find((widget) => widget.type === 'menu') ?? null
}

export function menuCurrency(widget: Widget | null | undefined): string {
  return widget?.config.currency?.trim() || 'AED'
}

export function menuCategories(widget: Widget | null | undefined): MenuCategory[] {
  if (!Array.isArray(widget?.config.categories)) return []
  return widget.config.categories
    .map((category) => ({ id: String(category.id ?? ''), name: String(category.name ?? '') }))
    .filter((category) => category.id)
    .slice(0, maxMenuCategories)
}

export function menuItems(widget: Widget | null | undefined): MenuItem[] {
  if (!Array.isArray(widget?.config.items)) return []
  const categoryIds = new Set(menuCategories(widget).map((category) => category.id))
  return widget.config.items
    .map((item) => ({
      id: String(item.id ?? ''),
      categoryId: String(item.categoryId ?? ''),
      name: String(item.name ?? ''),
      description: String(item.description ?? ''),
      price: String(item.price ?? ''),
      imageUrl: String(item.imageUrl ?? ''),
    }))
    .filter((item) => item.id && categoryIds.has(item.categoryId))
    .slice(0, maxMenuItems)
}

export function formatMenuPrice(currency: string, price: string): string {
  const amount = price.trim()
  return amount ? `${currency} ${amount}` : currency
}

export function buildAllowedCommands(widgets: Widget[]): Record<string, string> {
  const allowed: Record<string, string> = {}
  for (const widget of visibleWidgets(widgets)) {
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
    if (widgetHidden(widget)) continue
    if (widget.type === 'whatsapp') {
      const digits = (widget.config.phone ?? '').replace(/\D/g, '')
      if (digits.length < 8 || digits.length > 15) {
        throw new Error(`Add a country code and number for “${widget.label}”.`)
      }
    }
    if (widget.type === 'images' && widgetImages(widget).length === 0) {
      throw new Error(`Add at least one image for “${widget.label}”.`)
    }
    if (widget.type === 'pdf' && widgetPdfPages(widget).length === 0) {
      throw new Error(`Add a PDF for “${widget.label}”.`)
    }
    if (widget.type === 'menu') {
      const categories = menuCategories(widget)
      const items = menuItems(widget)
      if (categories.length === 0) throw new Error(`Add at least one category for “${widget.label}”.`)
      if (categories.some((category) => !category.name.trim())) throw new Error(`Every menu category needs a name.`)
      if (items.length === 0) throw new Error(`Add at least one menu item for “${widget.label}”.`)
      for (const item of items) {
        if (!item.name.trim()) throw new Error('Every menu item needs a name.')
        if (!item.price.trim()) throw new Error(`Add a price for “${item.name.trim() || 'a menu item'}”.`)
        if (!item.imageUrl.trim()) throw new Error(`Add an image for “${item.name.trim() || 'a menu item'}”.`)
      }
    }
    if (widget.type === 'text' && !widgetTextPlain(widget)) {
      throw new Error(`Add text for “${widget.label}”.`)
    }
    if (widget.type === 'text' && widgetTextPlain(widget).length > maxTextLength) {
      throw new Error(`Keep “${widget.label}” under ${maxTextLength} characters.`)
    }
  }
}

export function whatsAppUrl(widget: Widget): string | null {
  const digits = (widget.config.phone ?? '').replace(/\D/g, '')
  if (digits.length < 8) return null
  const text = widget.config.prefill?.trim()
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`
}
