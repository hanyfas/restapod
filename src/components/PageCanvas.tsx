import { useState, type ReactNode } from 'react'
import type { Theme, Widget } from '../lib/types'
import { widgetTextPlain } from '../lib/text'
import { galleryAutoSlide, galleryDisplay, galleryFit, gallerySlideEffect, gallerySlideSeconds, menuCategories, menuCurrency, menuItems, visibleWidgets, whatsAppUrl, widgetImages, widgetPdfPages } from '../lib/widgets'
import { DataBlock } from './DataBlock'
import { GalleryView } from './GalleryView'
import { ImageSlider } from './ImageSlider'
import { MenuBoard } from './MenuBoard'
import { PdfView } from './PdfView'
import { PdfViewer } from './PdfViewer'
import { TextBlock } from './TextBlock'
import { WidgetIcon } from './WidgetIcon'

interface PageCanvasProps {
  title: string
  greeting: string
  avatarUrl: string
  theme: Theme
  widgets: Widget[]
  mode: 'preview' | 'live'
  selectedId?: string
  presenceLabel?: string
  codeIdentifier?: string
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
  codeIdentifier = '',
  onWidget,
  children,
}: PageCanvasProps) {
  const backgroundImage = theme.backgroundImageUrl
    ? `linear-gradient(color-mix(in srgb, ${theme.backgroundColor} 82%, transparent), color-mix(in srgb, ${theme.backgroundColor} 88%, transparent)), url(${theme.backgroundImageUrl})`
    : undefined
  const shown = visibleWidgets(widgets)
  const [previewGalleryId, setPreviewGalleryId] = useState<string | null>(null)
  const [previewPdfId, setPreviewPdfId] = useState<string | null>(null)
  const previewGallery = shown.find((widget) => widget.id === previewGalleryId && widget.type === 'images') ?? null
  const previewPdf = shown.find((widget) => widget.id === previewPdfId && widget.type === 'pdf') ?? null

  if (mode === 'preview' && previewGallery && galleryDisplay(previewGallery) === 'page') {
    return (
      <GalleryView
        images={widgetImages(previewGallery)}
        theme={theme}
        fit={galleryFit(previewGallery)}
        autoSlide={galleryAutoSlide(previewGallery)}
        slideSeconds={gallerySlideSeconds(previewGallery)}
        slideEffect={gallerySlideEffect(previewGallery)}
        onBack={() => setPreviewGalleryId(null)}
      />
    )
  }
  if (mode === 'preview' && previewPdf && galleryDisplay(previewPdf) === 'page') {
    return <PdfView pages={widgetPdfPages(previewPdf)} theme={theme} onBack={() => setPreviewPdfId(null)} />
  }

  function renderAction(widget: Widget) {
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
          <WidgetIcon type={widget.type} />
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
        onClick={() => {
          if (mode === 'preview' && widget.type === 'images') {
            setPreviewGalleryId(widget.id)
            return
          }
          if (mode === 'preview' && widget.type === 'pdf') {
            setPreviewPdfId(widget.id)
            return
          }
          onWidget(widget)
        }}
      >
        {body}
      </button>
    )
  }

  function renderWidget(widget: Widget) {
    if (widget.type === 'images' && galleryDisplay(widget) !== 'page') {
      const images = widgetImages(widget)
      if (images.length > 0) {
        return (
          <ImageSlider
            key={widget.id}
            images={images}
            accentColor={theme.accentColor}
            fit={galleryFit(widget)}
            autoSlide={galleryAutoSlide(widget)}
            slideSeconds={gallerySlideSeconds(widget)}
            slideEffect={gallerySlideEffect(widget)}
          />
        )
      }
      if (mode === 'preview') {
        return (
          <p key={widget.id} className="rounded-2xl bg-black/10 px-4 py-8 text-center text-sm opacity-70" data-testid="image-slider-empty">
            Add images to show a slider here.
          </p>
        )
      }
      return null
    }
    if (widget.type === 'pdf' && galleryDisplay(widget) !== 'page') {
      const pages = widgetPdfPages(widget)
      if (pages.length > 0) {
        return <PdfViewer key={widget.id} pages={pages} accentColor={theme.accentColor} />
      }
      if (mode === 'preview') {
        return (
          <p key={widget.id} className="rounded-2xl bg-black/10 px-4 py-8 text-center text-sm opacity-70" data-testid="pdf-viewer-empty">
            Add a PDF to show it here.
          </p>
        )
      }
      return null
    }
    if (widget.type === 'text') {
      if (widgetTextPlain(widget)) {
        return <TextBlock key={widget.id} widget={widget} />
      }
      if (mode === 'preview') {
        return (
          <p key={widget.id} className="rounded-2xl bg-black/10 px-4 py-8 text-center text-sm opacity-70" data-testid="text-block-empty">
            Add text to show it here.
          </p>
        )
      }
      return null
    }
    if (widget.type === 'data') {
      return <DataBlock key={widget.id} label={widget.label} value={codeIdentifier} preview={mode === 'preview'} />
    }
    if (widget.type === 'menu') {
      const categories = menuCategories(widget)
      const items = menuItems(widget)
      if (items.length > 0) {
        return <MenuBoard key={widget.id} categories={categories} items={items} currency={menuCurrency(widget)} theme={theme} />
      }
      if (mode === 'preview') {
        return (
          <p key={widget.id} className="rounded-2xl bg-black/10 px-4 py-8 text-center text-sm opacity-70" data-testid="menu-board-empty">
            Add categories and items to show a menu here.
          </p>
        )
      }
      return null
    }
    return renderAction(widget)
  }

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
        <div className="mt-auto flex flex-col gap-5">
          {shown.map((widget) => renderWidget(widget))}
          {shown.length === 0 && (
            <p className="text-sm opacity-70" data-testid="empty-widgets">
              {mode === 'preview'
                ? 'Add widgets to your page so visitors can call, message, and reach you.'
                : 'This page has no actions yet.'}
            </p>
          )}
        </div>
      </div>
    </article>
  )
}
