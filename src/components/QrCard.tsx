import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { publicPageUrl } from '../lib/subqr'

export function QrCard({ slug }: { slug: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const url = publicPageUrl(window.location.origin, slug)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    void QRCode.toCanvas(canvas, url, {
      width: 220,
      margin: 1,
      color: { dark: '#1c1917', light: '#fffdf8' },
    })
  }, [url])

  async function download() {
    const data = await QRCode.toDataURL(url, { width: 800, margin: 2 })
    const link = document.createElement('a')
    link.href = data
    link.download = `${slug}-qr.png`
    link.click()
  }

  async function copyLink() {
    await navigator.clipboard.writeText(url)
  }

  return (
    <section className="w-full rounded-[2rem] bg-stone-100 p-4 text-stone-950 sm:p-5" data-testid="qr-card">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <canvas ref={canvasRef} className="h-auto w-[min(220px,70vw)] rounded-2xl" data-testid="qr-canvas" />
        <div className="min-w-0 w-full flex-1 text-center sm:text-left">
          <h2 className="font-display text-2xl sm:text-3xl">Your QR code</h2>
          <p className="mt-2 break-all text-sm text-stone-600" data-testid="public-url">{url}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            <button type="button" onClick={() => void download()} className="rounded-full bg-stone-950 px-4 py-2 text-sm text-stone-50" data-testid="qr-download">
              Download PNG
            </button>
            <button type="button" onClick={() => void copyLink()} className="rounded-full border border-stone-300 px-4 py-2 text-sm" data-testid="copy-link">
              Copy link
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
