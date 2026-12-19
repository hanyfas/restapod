import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { GalleryView } from '../components/GalleryView'
import { getPublishedPage } from '../lib/pages'
import type { PageRecord } from '../lib/types'
import { publicPagePath, readCodeIdentifier } from '../lib/subqr'
import { galleryAutoSlide, galleryDisplay, galleryFit, gallerySlideEffect, gallerySlideSeconds, galleryWidget, widgetHidden, widgetImages } from '../lib/widgets'

export function GalleryPage() {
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
      const gallery = galleryWidget(next.widgets, widgetId)
      if (!gallery || widgetHidden(gallery) || galleryDisplay(gallery) !== 'page') {
        navigate(pagePath, { replace: true })
        return
      }
      setPage(next)
      document.title = `${gallery.label} · Restapod`
    })
    return () => {
      ignore = true
    }
  }, [slug, widgetId, navigate, pagePath])

  if (missing) {
    return <main className="grid min-h-screen place-items-center px-6 text-stone-200">This page is not available.</main>
  }
  if (!page) {
    return <main className="grid min-h-screen place-items-center px-6 text-stone-300">Opening images…</main>
  }

  const gallery = galleryWidget(page.widgets, widgetId)
  return (
    <main className="min-h-dvh sm:px-4 sm:py-8">
      <GalleryView
        images={gallery ? widgetImages(gallery) : []}
        theme={page.theme}
        fit={galleryFit(gallery)}
        autoSlide={galleryAutoSlide(gallery)}
        slideSeconds={gallerySlideSeconds(gallery)}
        slideEffect={gallerySlideEffect(gallery)}
        live
        onBack={() => navigate(pagePath)}
      />
    </main>
  )
}
