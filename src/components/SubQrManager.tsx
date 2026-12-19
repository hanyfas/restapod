import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { Trash2 } from 'lucide-react'
import { errorMessage } from '../lib/errors'
import { saveSubQrs } from '../lib/pages'
import { maxSubQrs, normalizeIdentifier, publicPageUrl, validIdentifier } from '../lib/subqr'
import type { SubQr } from '../lib/types'

export function SubQrManager({ uid, slug, subQrs }: { uid: string; slug: string; subQrs: SubQr[] }) {
  const [identifier, setIdentifier] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function addSubQr() {
    const nextIdentifier = normalizeIdentifier(identifier)
    if (!validIdentifier(nextIdentifier)) {
      setError('Use 1–32 letters, numbers, spaces, hyphens, or underscores.')
      return
    }
    if (subQrs.some((item) => item.identifier.toLowerCase() === nextIdentifier.toLowerCase())) {
      setError('That code identifier is already used.')
      return
    }
    if (subQrs.length >= maxSubQrs) {
      setError(`You can add up to ${maxSubQrs} sub QR codes.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      await saveSubQrs(uid, [...subQrs, { id: crypto.randomUUID(), identifier: nextIdentifier }])
      setIdentifier('')
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  async function removeSubQr(id: string) {
    setBusy(true)
    setError('')
    try {
      await saveSubQrs(uid, subQrs.filter((item) => item.id !== id))
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="w-full rounded-[2rem] bg-stone-100 p-4 text-stone-950 sm:p-5" data-testid="sub-qr-manager">
      <h2 className="font-display text-2xl sm:text-3xl">Sub QR codes</h2>
      <p className="mt-2 text-sm text-stone-600">Each sub QR opens the same page and sends its own code identifier.</p>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          void addSubQr()
        }}
      >
        <input
          value={identifier}
          data-testid="sub-qr-identifier"
          onChange={(event) => setIdentifier(event.target.value)}
          className="min-w-0 flex-1 rounded-2xl border border-stone-300 bg-white px-4 py-3"
          placeholder="Table 5"
          maxLength={32}
        />
        <button type="submit" disabled={busy} className="rounded-full bg-stone-950 px-4 py-2 text-sm text-stone-50 disabled:opacity-60" data-testid="add-sub-qr">
          Add sub QR
        </button>
      </form>
      {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
      {subQrs.length === 0 ? (
        <p className="mt-4 text-sm text-stone-600" data-testid="sub-qr-empty">No sub QR codes yet.</p>
      ) : (
        <ul className="mt-4 grid gap-4">
          {subQrs.map((item) => (
            <li key={item.id}>
              <SubQrCard slug={slug} item={item} disabled={busy} onRemove={() => void removeSubQr(item.id)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function SubQrCard({ slug, item, disabled, onRemove }: { slug: string; item: SubQr; disabled: boolean; onRemove: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = publicPageUrl(window.location.origin, slug, item.identifier)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    void QRCode.toCanvas(canvas, url, {
      width: 180,
      margin: 1,
      color: { dark: '#1c1917', light: '#fffdf8' },
    })
  }, [url])

  async function download() {
    const data = await QRCode.toDataURL(url, { width: 800, margin: 2 })
    const link = document.createElement('a')
    link.href = data
    link.download = `${slug}-${item.identifier.replace(/\s+/g, '-')}-qr.png`
    link.click()
  }

  async function copyLink() {
    await navigator.clipboard.writeText(url)
  }

  return (
    <article className="flex flex-col items-center gap-4 rounded-[1.5rem] bg-white p-4 sm:flex-row sm:items-start" data-testid="sub-qr-card" data-identifier={item.identifier}>
      <canvas ref={canvasRef} className="h-auto w-[min(180px,70vw)] rounded-2xl" />
      <div className="min-w-0 w-full flex-1 text-center sm:text-left">
        <h3 className="font-display text-2xl">{item.identifier}</h3>
        <p className="mt-2 break-all text-sm text-stone-600">{url}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
          <button type="button" onClick={() => void download()} className="rounded-full bg-stone-950 px-4 py-2 text-sm text-stone-50">
            Download PNG
          </button>
          <button type="button" onClick={() => void copyLink()} className="rounded-full border border-stone-300 px-4 py-2 text-sm">
            Copy link
          </button>
          <button type="button" disabled={disabled} onClick={onRemove} className="grid size-10 place-items-center rounded-full text-red-700" aria-label={`Delete ${item.identifier}`} data-testid="remove-sub-qr">
            <Trash2 size={18} />
          </button>
        </div>
      </div>
    </article>
  )
}
