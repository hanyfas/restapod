import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { PdfView } from '../components/PdfView'
import { getPublishedPage } from '../lib/pages'
import type { PageRecord } from '../lib/types'
import { publicPagePath, readCodeIdentifier } from '../lib/subqr'
import { galleryDisplay, pdfWidget, widgetHidden, widgetPdfPages } from '../lib/widgets'

export function PdfPage() {
  const { slug = '', widgetId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const codeIdentifier = readCodeIdentifier(location.search)
  const pagePath = publicPagePath(slug, codeIdentifier)
  const [page, setPage] = useState<PageRecord | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    let ignore = false
    setMissing(false)
    setPage(null)
    getPublishedPage(slug).then((next) => {
      if (ignore) return
      if (!next) {
        setMissing(true)
        return
      }
      const pdf = pdfWidget(next.widgets, widgetId)
      if (!pdf || widgetHidden(pdf) || galleryDisplay(pdf) !== 'page') {
        navigate(pagePath, { replace: true })
        return
      }
      setPage(next)
      document.title = `${pdf.label} · Restapod`
    })
    return () => {
      ignore = true
    }
  }, [slug, widgetId, navigate, pagePath])

  if (missing) {
    return <main className="grid min-h-screen place-items-center px-6 text-stone-200">This page is not available.</main>
  }
  if (!page) {
    return <main className="grid min-h-screen place-items-center px-6 text-stone-300">Opening PDF…</main>
  }

  const pdf = pdfWidget(page.widgets, widgetId)
  return (
    <main className="min-h-dvh sm:px-4 sm:py-8">
      <PdfView
        pages={widgetPdfPages(pdf)}
        theme={page.theme}
        live
        onBack={() => navigate(pagePath)}
      />
    </main>
  )
}
