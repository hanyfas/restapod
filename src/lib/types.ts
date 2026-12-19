import type { Timestamp } from 'firebase/firestore'

export type WidgetType =
  | 'audio_call'
  | 'video_call'
  | 'message'
  | 'whatsapp'
  | 'photo'
  | 'video'
  | 'voice'
  | 'cloud_command'
  | 'chat'
  | 'images'
  | 'pdf'
  | 'menu'
  | 'text'
  | 'data'

export type DataSource = 'code'

export type GalleryDisplay = 'inline' | 'page'
export type GalleryFit = 'fit' | 'fill' | 'stretch'
export type GallerySlideSeconds = 3 | 5 | 8 | 10
export type GallerySlideEffect = 'cut' | 'push'
export type TextFont = 'outfit' | 'fraunces' | 'lora' | 'merriweather' | 'playfair' | 'nunito' | 'roboto' | 'oswald'
export type TextSize = 'sm' | 'md' | 'lg' | 'xl'
export type TextAlign = 'left' | 'center' | 'right'

export interface MenuCategory {
  id: string
  name: string
}

export interface MenuItem {
  id: string
  categoryId: string
  name: string
  description: string
  price: string
  imageUrl: string
}

export interface WidgetConfig {
  phone?: string
  prefill?: string
  command?: string
  images?: string[]
  pdfUrl?: string
  pdfPath?: string
  pages?: string[]
  currency?: string
  categories?: MenuCategory[]
  items?: MenuItem[]
  display?: GalleryDisplay
  fit?: GalleryFit
  autoSlide?: boolean
  slideSeconds?: GallerySlideSeconds
  slideEffect?: GallerySlideEffect
  textHtml?: string
  textFont?: TextFont
  textSize?: TextSize
  textAlign?: TextAlign
  color?: string
  dataSource?: DataSource
}

export interface SubQr {
  id: string
  identifier: string
}

export interface Widget {
  id: string
  type: WidgetType
  label: string
  order: number
  hidden?: boolean
  config: WidgetConfig
}

export interface Theme {
  backgroundColor: string
  backgroundImageUrl: string
  accentColor: string
  textColor: string
  widgetColor: string
}

export type VideoQuality = 'standard' | 'high'

export function normalizeVideoQuality(value: unknown): VideoQuality {
  return value === 'high' ? 'high' : 'standard'
}

export interface PageDoc {
  ownerId: string
  slug: string
  title: string
  greeting: string
  avatarUrl: string
  published: boolean
  videoQuality: VideoQuality
  createdAt: Timestamp
  updatedAt: Timestamp
  theme: Theme
  widgets: Widget[]
  allowedCommands: Record<string, string>
  subQrs: SubQr[]
}

export interface PageRecord extends Omit<PageDoc, 'createdAt' | 'updatedAt'> {
  id: string
}

export type PresenceStatus = 'available' | 'busy' | 'offline'

export interface PresenceDoc {
  pageId: string
  status: PresenceStatus
  lastSeen: Timestamp
}

export type InboxType = 'text' | 'photo' | 'video' | 'voice' | 'call' | 'command'

export interface InboxDoc {
  type: InboxType
  callerId: string
  callerName: string
  text: string
  mediaPath: string
  mediaUrl: string
  callStatus: string
  command: string
  callId: string
  codeId: string
  createdAt: Timestamp
  read: boolean
}

export interface InboxItem extends InboxDoc {
  id: string
}

export type CallMedia = 'audio' | 'video'
export type CallStatus = 'ringing' | 'active' | 'ended' | 'declined' | 'missed'

export interface SessionDescription {
  type: 'offer' | 'answer'
  sdp: string
}

export interface CallDoc {
  pageId: string
  ownerId: string
  callerId: string
  callerName: string
  codeId: string
  media: CallMedia
  videoQuality: VideoQuality
  status: CallStatus
  inboxLogged: boolean
  offer?: SessionDescription
  answer?: SessionDescription
  offerGen?: number
  answerGen?: number
  createdAt: Timestamp
}
