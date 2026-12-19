import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { PageCanvas } from '../components/PageCanvas'
import { errorMessage } from '../lib/errors'
import { uploadOwnerImage } from '../lib/media'
import { draftFromPage, savePage, type PageDraft } from '../lib/pages'
import type { Widget } from '../lib/types'
import { createWidget, moveWidget, widgetCatalog } from '../lib/widgets'
import { useOwnerPage } from './AppLayout'

export function EditorPage() {
  const { user } = useAuth()
  const { page } = useOwnerPage()
  const [draft, setDraft] = useState<PageDraft | null>(null)
  const [savedSlug, setSavedSlug] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    document.title = 'Edit page · Restapod'
  }, [])

  useEffect(() => {
    if (!page || draft) return
    setDraft(draftFromPage(page))
    setSavedSlug(page.slug)
  }, [page, draft])

  if (!draft || !user || savedSlug == null) return <p className="text-stone-300">Loading editor…</p>

  const pageDraft = draft
  const owner = user
  const currentSlug = savedSlug
  const selected = pageDraft.widgets.find((widget) => widget.id === selectedId) ?? null

  function updateDraft(patch: Partial<PageDraft>) {
    setDraft((current) => (current ? { ...current, ...patch } : current))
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

  async function onSave() {
    setSaving(true)
    setError('')
    try {
      await savePage(owner.uid, currentSlug, pageDraft)
      setSavedSlug(pageDraft.slug.trim().toLowerCase())
      setStatus('Saved')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  async function onPicture(kind: 'avatar' | 'background', file: File | undefined) {
    if (!file) return
    setError('')
    try {
      const url = await uploadOwnerImage(owner.uid, file, kind)
      if (kind === 'avatar') updateDraft({ avatarUrl: url })
      else updateDraft({ theme: { ...pageDraft.theme, backgroundImageUrl: url } })
    } catch (caught) {
      setError(errorMessage(caught))
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-8">
      <div className="order-2 lg:order-1">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl text-stone-50 sm:text-4xl">Page builder</h1>
          <button type="button" onClick={() => void onSave()} disabled={saving} className="rounded-full bg-orange-700 px-5 py-2 text-white disabled:opacity-60" data-testid="save-page">
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
        {error && <p className="mb-3 text-sm text-red-300" role="alert">{error}</p>}
        {status && <p className="mb-3 text-sm text-emerald-300" data-testid="save-status">{status}</p>}

        <section className="mb-6 rounded-[1.5rem] bg-stone-900 p-4 sm:p-5">
          <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-stone-400">Page</h2>
          <label className="mb-3 block text-sm text-stone-300">
            Title
            <input value={draft.title} data-testid="page-title" onChange={(event) => updateDraft({ title: event.target.value })} className="mt-1 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50" />
          </label>
          <label className="mb-3 block text-sm text-stone-300">
            Greeting
            <textarea value={draft.greeting} data-testid="page-greeting" onChange={(event) => updateDraft({ greeting: event.target.value })} className="mt-1 min-h-24 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50" />
          </label>
          <label className="mb-3 block text-sm text-stone-300">
            Link
            <span className="mt-1 flex items-center gap-2 rounded-2xl bg-stone-950 px-4 py-3">
              <span className="text-stone-500">/p/</span>
              <input value={draft.slug} data-testid="page-slug" onChange={(event) => updateDraft({ slug: event.target.value.toLowerCase() })} className="w-full bg-transparent text-stone-50 outline-none" />
            </span>
          </label>
          <label className="flex items-center gap-2 text-sm text-stone-200">
            <input type="checkbox" checked={draft.published} data-testid="page-published" onChange={(event) => updateDraft({ published: event.target.checked })} />
            Published
          </label>
        </section>

        <section className="mb-6 rounded-[1.5rem] bg-stone-900 p-4 sm:p-5">
          <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-stone-400">Appearance</h2>
          <div className="grid gap-3">
            <ColorField label="Background color" testId="theme-background" value={draft.theme.backgroundColor} onChange={(backgroundColor) => updateDraft({ theme: { ...draft.theme, backgroundColor } })} />
            <ColorField label="Accent color" testId="theme-accent" value={draft.theme.accentColor} onChange={(accentColor) => updateDraft({ theme: { ...draft.theme, accentColor } })} />
            <ColorField label="Text color" testId="theme-text" value={draft.theme.textColor} onChange={(textColor) => updateDraft({ theme: { ...draft.theme, textColor } })} />
            <ColorField label="Widget color" testId="theme-widget" value={draft.theme.widgetColor} onChange={(widgetColor) => updateDraft({ theme: { ...draft.theme, widgetColor } })} />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <PictureField
              label="Profile picture"
              testId="avatar-file"
              saved={Boolean(draft.avatarUrl)}
              previewUrl={draft.avatarUrl}
              onFile={(file) => void onPicture('avatar', file)}
            />
            <PictureField
              label="Background picture"
              testId="background-file"
              saved={Boolean(draft.theme.backgroundImageUrl)}
              previewUrl={draft.theme.backgroundImageUrl}
              onFile={(file) => void onPicture('background', file)}
            />
          </div>
          {draft.avatarUrl && (
            <button type="button" className="mt-3 mr-4 text-sm text-stone-400 underline" onClick={() => updateDraft({ avatarUrl: '' })}>
              Remove profile picture
            </button>
          )}
          {draft.theme.backgroundImageUrl && (
            <button type="button" className="mt-3 text-sm text-stone-400 underline" onClick={() => updateDraft({ theme: { ...draft.theme, backgroundImageUrl: '' } })}>
              Remove background picture
            </button>
          )}
        </section>

        <section className="mb-6 rounded-[1.5rem] bg-stone-900 p-4 sm:p-5">
          <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-stone-400">Calls</h2>
          <label className="block text-sm text-stone-300">
            Video quality
            <select
              value={draft.videoQuality}
              data-testid="video-quality"
              onChange={(event) => updateDraft({ videoQuality: event.target.value === 'high' ? 'high' : 'standard' })}
              className="mt-1 w-full rounded-2xl bg-stone-950 px-4 py-3 text-stone-50"
            >
              <option value="standard">Standard · 540p</option>
              <option value="high">High · 720p</option>
            </select>
          </label>
          <p className="mt-2 text-sm text-stone-400">High uses more data. Both sides of a video call use the saved choice.</p>
        </section>

        <section className="mb-6 rounded-[1.5rem] bg-stone-900 p-4 sm:p-5">
          <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-stone-400">Widgets</h2>
          <ul className="flex flex-col gap-2">
            {draft.widgets.map((widget) => (
              <li key={widget.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
                <button type="button" className="min-w-0 truncate rounded-2xl bg-stone-950 px-4 py-3 text-left" onClick={() => setSelectedId(widget.id)} data-testid={`select-${widget.type}`}>
                  {widget.label}
                </button>
                <button type="button" aria-label={`Move up ${widget.label}`} className="min-h-11 rounded-full bg-stone-950 px-3 py-2 text-sm" onClick={() => updateDraft({ widgets: moveWidget(draft.widgets, widget.id, -1) })}>
                  Up
                </button>
                <button type="button" aria-label={`Move down ${widget.label}`} className="min-h-11 rounded-full bg-stone-950 px-3 py-2 text-sm" onClick={() => updateDraft({ widgets: moveWidget(draft.widgets, widget.id, 1) })}>
                  Down
                </button>
              </li>
            ))}
          </ul>
          {selected && (
            <div className="mt-4 rounded-2xl bg-stone-950 p-4" data-testid="widget-settings">
              <label className="block text-sm text-stone-300">
                Label
                <input value={selected.label} data-testid="widget-label" onChange={(event) => updateWidget(selected.id, { label: event.target.value })} className="mt-1 w-full rounded-xl bg-stone-900 px-3 py-2 text-stone-50" />
              </label>
              {selected.type === 'whatsapp' && (
                <>
                  <label className="mt-3 block text-sm text-stone-300">
                    WhatsApp number
                    <input value={selected.config.phone ?? ''} inputMode="tel" data-testid="whatsapp-phone" onChange={(event) => updateWidget(selected.id, { config: { ...selected.config, phone: event.target.value } })} className="mt-1 w-full rounded-xl bg-stone-900 px-3 py-2 text-stone-50" placeholder="971501234567" />
                  </label>
                  <label className="mt-3 block text-sm text-stone-300">
                    Prefilled message
                    <input value={selected.config.prefill ?? ''} data-testid="whatsapp-prefill" onChange={(event) => updateWidget(selected.id, { config: { ...selected.config, prefill: event.target.value } })} className="mt-1 w-full rounded-xl bg-stone-900 px-3 py-2 text-stone-50" />
                  </label>
                </>
              )}
              {selected.type === 'cloud_command' && (
                <label className="mt-3 block text-sm text-stone-300">
                  Command key
                  <input value={selected.config.command ?? ''} data-testid="command-key" onChange={(event) => updateWidget(selected.id, { config: { ...selected.config, command: event.target.value } })} className="mt-1 w-full rounded-xl bg-stone-900 px-3 py-2 text-stone-50" placeholder="open_door" />
                </label>
              )}
              <button
                type="button"
                className="mt-3 text-sm text-red-300"
                data-testid="remove-widget"
                onClick={() => {
                  updateDraft({ widgets: draft.widgets.filter((widget) => widget.id !== selected.id).map((widget, order) => ({ ...widget, order })) })
                  setSelectedId(null)
                }}
              >
                Remove widget
              </button>
            </div>
          )}
          <div className="mt-4">
            <h3 className="mb-2 text-sm text-stone-400">Add widget</h3>
            <div className="flex flex-wrap gap-2">
              {widgetCatalog.map((kind) => (
                <button
                  key={kind.type}
                  type="button"
                  data-testid={`add-${kind.type}`}
                  className="rounded-full bg-stone-100 px-3 py-2 text-sm text-stone-950"
                  onClick={() => {
                    const widget = createWidget(kind.type, draft.widgets.length)
                    updateDraft({ widgets: [...draft.widgets, widget] })
                    setSelectedId(widget.id)
                  }}
                >
                  {kind.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
      <div className="order-1 lg:sticky lg:top-24 lg:order-2">
        <PageCanvas
          title={draft.title || 'Untitled'}
          greeting={draft.greeting}
          avatarUrl={draft.avatarUrl}
          theme={draft.theme}
          widgets={draft.widgets}
          mode="preview"
          selectedId={selectedId ?? undefined}
          onWidget={(widget) => setSelectedId(widget.id)}
        />
      </div>
    </div>
  )
}

function ColorField({ label, value, onChange, testId }: { label: string; value: string; onChange: (value: string) => void; testId: string }) {
  return (
    <label className="flex flex-wrap items-center justify-between gap-3 text-sm text-stone-300">
      {label}
      <span className="flex items-center gap-2">
        <input type="color" aria-label={label} data-testid={testId} value={toColorInput(value)} onChange={(event) => onChange(event.target.value)} />
        <span className="font-mono text-xs uppercase">{value}</span>
      </span>
    </label>
  )
}

function toColorInput(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'
}

function PictureField({
  label,
  testId,
  saved,
  previewUrl,
  onFile,
}: {
  label: string
  testId: string
  saved: boolean
  previewUrl: string
  onFile: (file: File | undefined) => void
}) {
  return (
    <label className="text-sm text-stone-300">
      {label}
      <span className="mt-2 flex items-center gap-3">
        {previewUrl ? (
          <img src={previewUrl} alt="" className="size-12 rounded-xl object-cover" />
        ) : (
          <span className="grid size-12 place-items-center rounded-xl bg-stone-950 text-xs text-stone-500">None</span>
        )}
        <span className="rounded-full bg-stone-100 px-3 py-2 text-xs text-stone-950">{saved ? 'Replace picture' : 'Choose picture'}</span>
      </span>
      <span className="mt-1 block text-xs text-stone-500">{saved ? 'Picture saved' : 'No picture yet'}</span>
      <input type="file" accept="image/*" data-testid={testId} className="sr-only" onChange={(event) => onFile(event.target.files?.[0])} />
    </label>
  )
}
