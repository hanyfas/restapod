import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Copy, Eye, EyeOff, Trash2 } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { MenuEditor } from '../components/MenuEditor'
import { PageCanvas } from '../components/PageCanvas'
import { TextEditor } from '../components/TextEditor'
import { WidgetIcon } from '../components/WidgetIcon'
import { errorMessage } from '../lib/errors'
import { uploadGalleryImage, uploadMenuImage, uploadPdf, uploadPdfPage } from '../lib/media'
import { renderPdfPages } from '../lib/pdf'
import { draftFromPage, savePage, type PageDraft } from '../lib/pages'
import type { Widget } from '../lib/types'
import { cloneWidget, createWidget, galleryAutoSlide, galleryDisplay, galleryFit, gallerySlideEffect, gallerySlideOptions, gallerySlideSeconds, maxGalleryImages, maxPageWidgets, menuItems, moveWidget, repeatableWidgetTypes, sortWidgets, widgetCatalog, widgetHidden, widgetImages, widgetPdfPages } from '../lib/widgets'
import { useOwnerPage } from './AppLayout'

export function WidgetsPage() {
  const { user } = useAuth()
  const { page } = useOwnerPage()
  const [draft, setDraft] = useState<PageDraft | null>(null)
  const [savedSlug, setSavedSlug] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadLabel, setUploadLabel] = useState('')
  const [openWidgetIds, setOpenWidgetIds] = useState<string[]>([])

  useEffect(() => {
    document.title = 'Widgets · Restapod'
  }, [])

  useEffect(() => {
    if (!page || draft) return
    setDraft(draftFromPage(page))
    setSavedSlug(page.slug)
  }, [page, draft])

  if (!draft || !user || savedSlug == null) return <p className="text-stone-300">Loading widgets…</p>

  const pageDraft = draft
  const owner = user
  const currentSlug = savedSlug
  const widgets = sortWidgets(pageDraft.widgets)
  const usedTypes = new Set(widgets.filter((widget) => !repeatableWidgetTypes.has(widget.type)).map((widget) => widget.type))
  const available = widgetCatalog.filter((kind) => repeatableWidgetTypes.has(kind.type) || !usedTypes.has(kind.type))

  function updateWidgets(next: Widget[]) {
    setDraft((current) => (current ? { ...current, widgets: next } : current))
    setStatus('')
  }

  function updateWidget(id: string, patch: Partial<Widget>) {
    setDraft((current) => {
      if (!current) return current
      return {
        ...current,
        widgets: current.widgets.map((widget) => (widget.id === id ? { ...widget, ...patch, config: patch.config ?? widget.config } : widget)),
      }
    })
    setStatus('')
  }

  function addWidget(type: Widget['type']) {
    if ((!repeatableWidgetTypes.has(type) && usedTypes.has(type)) || widgets.length >= maxPageWidgets) return
    const next = createWidget(type, widgets.length)
    updateWidgets([...widgets, next])
    setOpenWidgetIds((current) => (current.includes(next.id) ? current : [...current, next.id]))
  }

  function cloneTextWidget(widget: Widget) {
    if (widget.type !== 'text' || widgets.length >= maxPageWidgets) return
    const index = widgets.findIndex((entry) => entry.id === widget.id)
    if (index < 0) return
    const next = cloneWidget(widget, index + 1)
    const inserted = [...widgets]
    inserted.splice(index + 1, 0, next)
    updateWidgets(inserted.map((entry, order) => ({ ...entry, order })))
    setOpenWidgetIds((current) => (current.includes(next.id) ? current : [...current, next.id]))
  }

  function removeWidget(id: string) {
    updateWidgets(widgets.filter((widget) => widget.id !== id).map((widget, order) => ({ ...widget, order })))
    setOpenWidgetIds((current) => current.filter((widgetId) => widgetId !== id))
  }

  function toggleWidget(id: string) {
    setOpenWidgetIds((current) => (current.includes(id) ? current.filter((widgetId) => widgetId !== id) : [...current, id]))
  }

  async function onGalleryFiles(widget: Widget, files: FileList | null) {
    if (!files?.length) return
    const current = widgetImages(widget)
    const room = maxGalleryImages - current.length
    if (room <= 0) {
      setError(`You can add up to ${maxGalleryImages} images.`)
      return
    }
    setUploading(true)
    setError('')
    try {
      setUploadLabel('Uploading…')
      const uploaded: string[] = []
      for (const file of Array.from(files).slice(0, room)) {
        uploaded.push(await uploadGalleryImage(owner.uid, file))
      }
      updateWidget(widget.id, { config: { ...widget.config, images: [...current, ...uploaded] } })
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setUploading(false)
      setUploadLabel('')
    }
  }

  async function onPdfFile(widget: Widget, file: File | undefined) {
    if (!file) return
    setUploading(true)
    setError('')
    try {
      setUploadLabel('Preparing PDF…')
      const rendered = await renderPdfPages(file)
      setUploadLabel('Uploading…')
      const uploaded = await uploadPdf(owner.uid, file)
      const pages: string[] = []
      for (const [index, page] of rendered.entries()) {
        pages.push(await uploadPdfPage(owner.uid, page, index))
      }
      updateWidget(widget.id, { config: { ...widget.config, ...uploaded, pages } })
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setUploading(false)
      setUploadLabel('')
    }
  }

  async function onMenuImage(widget: Widget, itemId: string, file: File | undefined) {
    if (!file) return
    setUploading(true)
    setUploadLabel('Uploading…')
    setError('')
    try {
      const imageUrl = await uploadMenuImage(owner.uid, file)
      updateWidget(widget.id, {
        config: {
          ...widget.config,
          items: menuItems(widget).map((item) => (item.id === itemId ? { ...item, imageUrl } : item)),
        },
      })
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setUploading(false)
      setUploadLabel('')
    }
  }

  async function onSave() {
    setSaving(true)
    setError('')
    try {
      await savePage(owner.uid, currentSlug, pageDraft)
      setStatus('Saved')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8">
      <div>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl text-stone-50 sm:text-4xl">Widgets</h1>
          <button type="button" onClick={() => void onSave()} disabled={saving} className="rounded-full bg-orange-700 px-5 py-2 text-white disabled:opacity-60" data-testid="save-widgets">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
        {error && <p className="mb-3 text-sm text-red-300" role="alert">{error}</p>}
        {status && <p className="mb-3 text-sm text-emerald-300" data-testid="save-status">{status}</p>}

        <section className="mb-6 rounded-[1.5rem] bg-stone-900 p-4 sm:p-5">
          <h2 className="mb-2 text-sm uppercase tracking-[0.16em] text-stone-400">Add a widget</h2>
          <p className="mb-4 text-sm text-stone-400">Choose a widget to place it on your page.</p>
          {available.length === 0 ? (
            <p className="text-sm text-stone-300" data-testid="all-widgets-added">Every widget is already on your page.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {available.map((kind) => (
                <button
                  key={kind.type}
                  type="button"
                  data-testid={`add-${kind.type}`}
                  className="flex items-center gap-3 rounded-2xl bg-stone-950 px-4 py-3 text-left"
                  onClick={() => addWidget(kind.type)}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-700 text-white">
                    <WidgetIcon type={kind.type} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium text-stone-50">{kind.label}</span>
                    <span className="block text-sm text-stone-400">{kind.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="mb-6">
          <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-stone-400">On your page</h2>
          {widgets.length === 0 ? (
            <p className="rounded-[1.5rem] bg-stone-900 p-5 text-stone-200" data-testid="empty-widgets-owner">
              Add widgets to your page so visitors can call, message, and reach you.
            </p>
          ) : (
            <ul className="flex flex-col gap-4">
              {widgets.map((widget, index) => {
                const open = openWidgetIds.includes(widget.id)
                return (
                <li key={widget.id} className={`rounded-[1.5rem] bg-stone-900 p-4 sm:p-5 ${widgetHidden(widget) ? 'opacity-70' : ''}`} data-testid={`widget-card-${widget.type}`}>
                  <div className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${open ? 'mb-4' : ''}`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-label={open ? `Collapse ${widget.label}` : `Expand ${widget.label}`}
                      data-testid="toggle-widget"
                      className="flex min-w-0 items-center gap-3 text-left sm:flex-1"
                      onClick={() => toggleWidget(widget.id)}
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-700 text-white">
                        <WidgetIcon type={widget.type} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-stone-50">{widget.label || 'Untitled widget'}</p>
                        <p className="text-sm text-stone-400">
                          {widgetCatalog.find((kind) => kind.type === widget.type)?.label ?? 'Widget'}
                          {widgetHidden(widget) ? ' · Hidden' : ''}
                        </p>
                      </div>
                      <ChevronDown size={18} className={`ml-auto shrink-0 text-stone-400 transition ${open ? 'rotate-180' : ''}`} />
                    </button>
                    <div className="flex shrink-0 items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label={widgetHidden(widget) ? `Show ${widget.label}` : `Hide ${widget.label}`}
                        data-testid="hide-widget"
                        className="grid size-11 place-items-center rounded-full bg-stone-950 text-stone-100"
                        onClick={() => updateWidget(widget.id, { hidden: !widgetHidden(widget) })}
                      >
                        {widgetHidden(widget) ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                      {widget.type === 'text' && (
                      <button
                        type="button"
                        aria-label={`Clone ${widget.label}`}
                        data-testid="clone-widget"
                        disabled={widgets.length >= maxPageWidgets}
                        className="grid size-11 place-items-center rounded-full bg-stone-950 text-stone-100 disabled:opacity-30"
                        onClick={() => cloneTextWidget(widget)}
                      >
                        <Copy size={18} />
                      </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Move up ${widget.label}`}
                        disabled={index === 0}
                        className="grid size-11 place-items-center rounded-full bg-stone-950 text-stone-100 disabled:opacity-30"
                        onClick={() => updateWidgets(moveWidget(widgets, widget.id, -1))}
                      >
                        <ChevronUp size={20} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move down ${widget.label}`}
                        disabled={index === widgets.length - 1}
                        className="grid size-11 place-items-center rounded-full bg-stone-950 text-stone-100 disabled:opacity-30"
                        onClick={() => updateWidgets(moveWidget(widgets, widget.id, 1))}
                      >
                        <ChevronDown size={20} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${widget.label}`}
                        data-testid="remove-widget"
                        className="grid size-11 place-items-center rounded-full bg-stone-950 text-red-300"
                        onClick={() => removeWidget(widget.id)}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                  {open && (
                  <div className="grid gap-4" data-testid="widget-settings">
                    <label className="block text-sm text-stone-300">
                      Label
                      <input
                        value={widget.label}
                        data-testid="widget-label"
                        onChange={(event) => updateWidget(widget.id, { label: event.target.value })}
                        className="mt-2 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
                      />
                    </label>
                    {widget.type === 'whatsapp' && (
                      <>
                        <label className="block text-sm text-stone-300">
                          WhatsApp number
                          <input
                            value={widget.config.phone ?? ''}
                            inputMode="tel"
                            data-testid="whatsapp-phone"
                            onChange={(event) => updateWidget(widget.id, { config: { ...widget.config, phone: event.target.value } })}
                            className="mt-2 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
                            placeholder="971501234567"
                          />
                        </label>
                        <label className="block text-sm text-stone-300">
                          Prefilled message
                          <input
                            value={widget.config.prefill ?? ''}
                            data-testid="whatsapp-prefill"
                            onChange={(event) => updateWidget(widget.id, { config: { ...widget.config, prefill: event.target.value } })}
                            className="mt-2 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
                          />
                        </label>
                      </>
                    )}
                    {widget.type === 'cloud_command' && (
                      <label className="block text-sm text-stone-300">
                        Command key
                        <input
                          value={widget.config.command ?? ''}
                          data-testid="command-key"
                          onChange={(event) => updateWidget(widget.id, { config: { ...widget.config, command: event.target.value } })}
                          className="mt-2 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
                          placeholder="open_door"
                        />
                      </label>
                    )}
                    {widget.type === 'images' && (
                      <div className="grid gap-3">
                        <fieldset className="grid gap-2">
                          <legend className="text-sm text-stone-300">Display</legend>
                          <label className="flex items-center gap-2 text-sm text-stone-200">
                            <input
                              type="radio"
                              name={`gallery-display-${widget.id}`}
                              data-testid="gallery-display-inline"
                              checked={galleryDisplay(widget) === 'inline'}
                              onChange={() => updateWidget(widget.id, { config: { ...widget.config, display: 'inline' } })}
                            />
                            Show the slider on the page
                          </label>
                          <label className="flex items-center gap-2 text-sm text-stone-200">
                            <input
                              type="radio"
                              name={`gallery-display-${widget.id}`}
                              data-testid="gallery-display-page"
                              checked={galleryDisplay(widget) === 'page'}
                              onChange={() => updateWidget(widget.id, { config: { ...widget.config, display: 'page' } })}
                            />
                            Show as a button that opens the slider
                          </label>
                        </fieldset>
                        <fieldset className="grid gap-2">
                          <legend className="text-sm text-stone-300">Fitting</legend>
                          <div className="flex flex-wrap gap-2">
                            {([
                              ['fit', 'Fit'],
                              ['fill', 'Fill'],
                              ['stretch', 'Stretch'],
                            ] as const).map(([value, label]) => (
                              <button
                                key={value}
                                type="button"
                                data-testid={`gallery-fit-${value}`}
                                aria-pressed={galleryFit(widget) === value}
                                className={`rounded-full px-3 py-2 text-sm ${galleryFit(widget) === value ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-200'}`}
                                onClick={() => updateWidget(widget.id, { config: { ...widget.config, fit: value } })}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </fieldset>
                        <fieldset className="grid gap-2">
                          <legend className="text-sm text-stone-300">Slide</legend>
                          <div className="flex flex-wrap gap-2">
                            {([
                              ['cut', 'Cut'],
                              ['push', 'Push'],
                            ] as const).map(([value, label]) => (
                              <button
                                key={value}
                                type="button"
                                data-testid={`gallery-slide-effect-${value}`}
                                aria-pressed={gallerySlideEffect(widget) === value}
                                className={`rounded-full px-3 py-2 text-sm ${gallerySlideEffect(widget) === value ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-200'}`}
                                onClick={() => updateWidget(widget.id, { config: { ...widget.config, slideEffect: value } })}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </fieldset>
                        <fieldset className="grid gap-2">
                          <legend className="text-sm text-stone-300">Auto slide</legend>
                          <button
                            type="button"
                            data-testid="gallery-auto-slide"
                            aria-pressed={galleryAutoSlide(widget)}
                            className={`w-fit rounded-full px-3 py-2 text-sm ${galleryAutoSlide(widget) ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-200'}`}
                            onClick={() => updateWidget(widget.id, { config: { ...widget.config, autoSlide: !galleryAutoSlide(widget) } })}
                          >
                            {galleryAutoSlide(widget) ? 'Auto slide on' : 'Auto slide off'}
                          </button>
                          {galleryAutoSlide(widget) && (
                            <div className="flex flex-wrap gap-2">
                              {gallerySlideOptions.map((seconds) => (
                                <button
                                  key={seconds}
                                  type="button"
                                  data-testid={`gallery-slide-${seconds}`}
                                  aria-pressed={gallerySlideSeconds(widget) === seconds}
                                  className={`rounded-full px-3 py-2 text-sm ${gallerySlideSeconds(widget) === seconds ? 'bg-stone-100 text-stone-950' : 'bg-stone-950 text-stone-200'}`}
                                  onClick={() => updateWidget(widget.id, { config: { ...widget.config, slideSeconds: seconds } })}
                                >
                                  Every {seconds}s
                                </button>
                              ))}
                            </div>
                          )}
                        </fieldset>
                        {widgetImages(widget).length > 0 && (
                          <ul className="grid grid-cols-3 gap-2">
                            {widgetImages(widget).map((url) => (
                              <li key={url} className="relative overflow-hidden rounded-2xl bg-stone-950">
                                <img src={url} alt="" className="aspect-square w-full object-cover" />
                                <button
                                  type="button"
                                  aria-label="Remove image"
                                  data-testid="remove-gallery-image"
                                  className="absolute right-1 top-1 grid size-8 place-items-center rounded-full bg-stone-950/80 text-red-300"
                                  onClick={() => updateWidget(widget.id, { config: { ...widget.config, images: widgetImages(widget).filter((item) => item !== url) } })}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        <label className="block text-sm text-stone-300">
                          Upload images
                          <span className="mt-2 flex w-fit rounded-full bg-stone-100 px-3 py-2 text-xs text-stone-950">
                            {uploading ? uploadLabel || 'Uploading…' : 'Choose images'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            data-testid="gallery-files"
                            disabled={uploading || widgetImages(widget).length >= maxGalleryImages}
                            className="sr-only"
                            onChange={(event) => {
                              void onGalleryFiles(widget, event.target.files)
                              event.target.value = ''
                            }}
                          />
                        </label>
                        <p className="text-xs text-stone-500">{widgetImages(widget).length} of {maxGalleryImages} images</p>
                      </div>
                    )}
                    {widget.type === 'pdf' && (
                      <div className="grid gap-3">
                        <fieldset className="grid gap-2">
                          <legend className="text-sm text-stone-300">Display</legend>
                          <label className="flex items-center gap-2 text-sm text-stone-200">
                            <input
                              type="radio"
                              name={`pdf-display-${widget.id}`}
                              data-testid="pdf-display-inline"
                              checked={galleryDisplay(widget) === 'inline'}
                              onChange={() => updateWidget(widget.id, { config: { ...widget.config, display: 'inline' } })}
                            />
                            Show the PDF on the page
                          </label>
                          <label className="flex items-center gap-2 text-sm text-stone-200">
                            <input
                              type="radio"
                              name={`pdf-display-${widget.id}`}
                              data-testid="pdf-display-page"
                              checked={galleryDisplay(widget) === 'page'}
                              onChange={() => updateWidget(widget.id, { config: { ...widget.config, display: 'page' } })}
                            />
                            Show as a button that opens the PDF
                          </label>
                        </fieldset>
                        {widgetPdfPages(widget).length > 0 && (
                          <div className="flex items-center justify-between gap-3 rounded-2xl bg-stone-950 px-4 py-3">
                            <p className="truncate text-sm text-stone-200" data-testid="pdf-file-name">
                              PDF uploaded · {widgetPdfPages(widget).length} {widgetPdfPages(widget).length === 1 ? 'page' : 'pages'}
                            </p>
                            <button
                              type="button"
                              aria-label="Remove PDF"
                              data-testid="remove-pdf"
                              className="grid size-8 place-items-center rounded-full text-red-300"
                              onClick={() => updateWidget(widget.id, { config: { ...widget.config, pdfUrl: '', pdfPath: '', pages: [] } })}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                        <label className="block text-sm text-stone-300">
                          Upload PDF
                          <span className="mt-2 flex w-fit rounded-full bg-stone-100 px-3 py-2 text-xs text-stone-950">
                            {uploading ? uploadLabel || 'Uploading…' : widgetPdfPages(widget).length > 0 ? 'Replace PDF' : 'Choose PDF'}
                          </span>
                          <input
                            type="file"
                            accept="application/pdf,.pdf"
                            data-testid="pdf-file"
                            disabled={uploading}
                            className="sr-only"
                            onChange={(event) => {
                              void onPdfFile(widget, event.target.files?.[0])
                              event.target.value = ''
                            }}
                          />
                        </label>
                      </div>
                    )}
                    {widget.type === 'menu' && (
                      <MenuEditor
                        widget={widget}
                        uploading={uploading}
                        onChange={(config) => updateWidget(widget.id, { config })}
                        onUploadImage={(itemId, file) => void onMenuImage(widget, itemId, file)}
                      />
                    )}
                    {widget.type === 'text' && (
                      <TextEditor widget={widget} onChange={(config) => updateWidget(widget.id, { config })} />
                    )}
                    {widget.type === 'data' && (
                      <label className="block text-sm text-stone-300">
                        Show
                        <select
                          value={widget.config.dataSource ?? 'code'}
                          data-testid="data-source"
                          onChange={(event) => updateWidget(widget.id, { config: { ...widget.config, dataSource: event.target.value === 'code' ? 'code' : 'code' } })}
                          className="mt-2 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
                        >
                          <option value="code">Code Identifier</option>
                        </select>
                      </label>
                    )}
                  </div>
                  )}
                </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
      <div className="lg:sticky lg:top-28">
        <PageCanvas
          title={draft.title || 'Untitled'}
          greeting={draft.greeting}
          avatarUrl={draft.avatarUrl}
          theme={draft.theme}
          widgets={draft.widgets}
          mode="preview"
          onWidget={() => undefined}
        />
      </div>
    </div>
  )
}
