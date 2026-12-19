import type { TextAlign, TextFont, TextSize, Widget } from './types'

export const maxTextLength = 4000

export const textFonts: { id: TextFont; label: string; family: string }[] = [
  { id: 'outfit', label: 'Outfit', family: '"Outfit", ui-sans-serif, system-ui, sans-serif' },
  { id: 'fraunces', label: 'Fraunces', family: '"Fraunces", ui-serif, Georgia, serif' },
  { id: 'lora', label: 'Lora', family: '"Lora", ui-serif, Georgia, serif' },
  { id: 'merriweather', label: 'Merriweather', family: '"Merriweather", ui-serif, Georgia, serif' },
  { id: 'playfair', label: 'Playfair Display', family: '"Playfair Display", ui-serif, Georgia, serif' },
  { id: 'nunito', label: 'Nunito', family: '"Nunito", ui-sans-serif, system-ui, sans-serif' },
  { id: 'roboto', label: 'Roboto', family: '"Roboto", ui-sans-serif, system-ui, sans-serif' },
  { id: 'oswald', label: 'Oswald', family: '"Oswald", ui-sans-serif, system-ui, sans-serif' },
]

export const textSizes: { id: TextSize; label: string; className: string }[] = [
  { id: 'sm', label: 'S', className: 'text-lg' },
  { id: 'md', label: 'M', className: 'text-xl' },
  { id: 'lg', label: 'L', className: 'text-2xl' },
  { id: 'xl', label: 'XL', className: 'text-4xl' },
]

const allowedTags = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'UL', 'OL', 'LI', 'DIV'])

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function serializeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent ?? '')
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const element = node as HTMLElement
  const tag = element.tagName
  if (tag === 'BR') return '<br>'
  const inner = [...element.childNodes].map(serializeNode).join('')
  if (!allowedTags.has(tag)) return inner
  const name = tag === 'DIV' ? 'p' : tag.toLowerCase()
  return `<${name}>${inner}</${name}>`
}

export function sanitizeTextHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return [...doc.body.childNodes].map(serializeNode).join('').slice(0, maxTextLength * 4)
}

export function textPlain(html: string): string {
  if (typeof DOMParser === 'undefined') return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  const doc = new DOMParser().parseFromString(sanitizeTextHtml(html), 'text/html')
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function widgetTextHtml(widget: Widget | null | undefined): string {
  return sanitizeTextHtml(widget?.config.textHtml ?? '')
}

export function widgetTextPlain(widget: Widget | null | undefined): string {
  return textPlain(widget?.config.textHtml ?? '')
}

export function widgetTextFont(widget: Widget | null | undefined): TextFont {
  return textFonts.some((font) => font.id === widget?.config.textFont) ? widget!.config.textFont! : 'outfit'
}

export function widgetTextFontFamily(widget: Widget | null | undefined): string {
  return textFonts.find((font) => font.id === widgetTextFont(widget))?.family ?? textFonts[0].family
}

export function widgetTextSize(widget: Widget | null | undefined): TextSize {
  const value = widget?.config.textSize
  return value === 'sm' || value === 'lg' || value === 'xl' ? value : 'md'
}

export function widgetTextSizeClass(widget: Widget | null | undefined): string {
  return textSizes.find((size) => size.id === widgetTextSize(widget))?.className ?? 'text-xl'
}

export function widgetTextAlign(widget: Widget | null | undefined): TextAlign {
  const value = widget?.config.textAlign
  return value === 'center' || value === 'right' ? value : 'left'
}

export function widgetTextColor(widget: Widget | null | undefined): string {
  const value = widget?.config.color?.trim() ?? ''
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : ''
}
