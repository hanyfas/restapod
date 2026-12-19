import { DoorOpen, Film, Image, MessageCircle, MessageSquare, Mic, Phone, Video } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Theme, Widget, WidgetType } from '../lib/types'
import { sortWidgets, whatsAppUrl } from '../lib/widgets'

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
}

interface PageCanvasProps {
  title: string
  greeting: string
  avatarUrl: string
  theme: Theme
  widgets: Widget[]
  mode: 'preview' | 'live'
  selectedId?: string
  presenceLabel?: string
  onWidget: (widget: Widget) => void
  children?: ReactNode
}

export function PageCanvas({
  title,
  greeting,
  avatarUrl,
  theme,
  widgets,
  mode,
  selectedId,
  presenceLabel,
  onWidget,
  children,
}: PageCanvasProps) {
  const backgroundImage = theme.backgroundImageUrl
    ? `linear-gradient(color-mix(in srgb, ${theme.backgroundColor} 82%, transparent), color-mix(in srgb, ${theme.backgroundColor} 88%, transparent)), url(${theme.backgroundImageUrl})`
    : undefined

  return (
    <article
      data-testid="page-canvas"
      className={`relative mx-auto flex w-full max-w-[390px] flex-col overflow-hidden shadow-2xl ${mode === 'live' ? 'min-h-dvh rounded-none sm:min-h-[640px] sm:rounded-[2rem]' : 'min-h-[560px] rounded-[2rem] sm:min-h-[640px]'}`}
      style={{
        backgroundColor: theme.backgroundColor,
        backgroundImage,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: theme.textColor,
      }}
    >
      <div className="flex flex-1 flex-col gap-5 px-5 py-8">
        <header className="flex items-center gap-4">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" className="size-16 rounded-full object-cover" style={{ boxShadow: `0 0 0 3px ${theme.accentColor}` }} />
          ) : (
            <div
              className="grid size-16 place-items-center rounded-full text-lg font-semibold text-white"
              style={{ background: theme.accentColor }}
            >
              {title.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate font-display text-3xl leading-none">{title}</h1>
            {presenceLabel && (
              <p data-testid="presence-pill" className="mt-1 text-sm opacity-80">
                {presenceLabel}
              </p>
            )}
          </div>
        </header>
        {greeting && <p className="text-base leading-relaxed">{greeting}</p>}
        {children}
        <div className="mt-auto flex flex-col gap-3">
          {sortWidgets(widgets).map((widget) => {
            const href = mode === 'live' && widget.type === 'whatsapp' ? whatsAppUrl(widget) : null
            const className = 'flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left shadow-sm transition active:scale-[0.99]'
            const style = {
              background: theme.widgetColor,
              color: theme.textColor,
              outline: selectedId === widget.id ? `2px solid ${theme.accentColor}` : undefined,
              outlineOffset: 2,
            }
            const body = (
              <>
                <span className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: theme.accentColor }}>
                  {icons[widget.type]}
                </span>
                <span className="font-medium">{widget.label}</span>
              </>
            )
            if (href) {
              return (
                <a key={widget.id} href={href} target="_blank" rel="noreferrer" className={className} style={style} data-testid={`widget-${widget.type}`}>
                  {body}
                </a>
              )
            }
            return (
              <button
                key={widget.id}
                type="button"
                className={className}
                style={style}
                data-testid={`widget-${widget.type}`}
                onClick={() => onWidget(widget)}
              >
                {body}
              </button>
            )
          })}
          {widgets.length === 0 && <p className="text-sm opacity-70">Add a widget to give visitors something to do.</p>}
        </div>
      </div>
    </article>
  )
}
