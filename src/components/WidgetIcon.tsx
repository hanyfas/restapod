import { DoorOpen, FileText, Film, Hash, Image, Images, MessageCircle, MessageSquare, Mic, Phone, Type, UtensilsCrossed, Video } from 'lucide-react'
import type { ReactNode } from 'react'
import type { WidgetType } from '../lib/types'

const icons: Record<WidgetType, ReactNode> = {
  audio_call: <Phone size={18} />,
  video_call: <Video size={18} />,
  message: <MessageSquare size={18} />,
  whatsapp: <MessageSquare size={18} />,
  photo: <Image size={18} />,
  video: <Film size={18} />,
  voice: <Mic size={18} />,
  cloud_command: <DoorOpen size={18} />,
  chat: <MessageCircle size={18} />,
  images: <Images size={18} />,
  pdf: <FileText size={18} />,
  menu: <UtensilsCrossed size={18} />,
  text: <Type size={18} />,
  data: <Hash size={18} />,
}

export function WidgetIcon({ type }: { type: WidgetType }) {
  return icons[type]
}
