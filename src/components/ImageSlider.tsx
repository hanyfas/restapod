import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { GalleryFit, GallerySlideEffect } from '../lib/types'
import { galleryFitClass } from '../lib/widgets'

export function ImageSlider({
  images,
  accentColor,
  fit = 'fill',
  autoSlide = false,
  slideSeconds = 5,
  slideEffect = 'cut',
}: {
  images: string[]
  accentColor: string
  fit?: GalleryFit
  autoSlide?: boolean
  slideSeconds?: number
  slideEffect?: GallerySlideEffect
}) {
  const [index, setIndex] = useState(0)
  const [timerKey, setTimerKey] = useState(0)
  const [outgoing, setOutgoing] = useState<number | null>(null)
  const [direction, setDirection] = useState<1 | -1>(1)
  const animatingRef = useRef(false)
  const indexRef = useRef(0)
  const goRef = useRef<(direction: -1 | 1) => void>(() => undefined)
  const pushing = slideEffect === 'push' && outgoing != null

  indexRef.current = Math.min(index, Math.max(images.length - 1, 0))

  useEffect(() => {
    if (!autoSlide || images.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const delay = Math.max(1, slideSeconds) * 1000
    const timer = window.setInterval(() => {
      if (document.hidden) return
      goRef.current(1)
    }, delay)
    return () => window.clearInterval(timer)
  }, [autoSlide, images.length, slideSeconds, slideEffect, timerKey])

  useEffect(() => {
    if (outgoing == null) return
    const timer = window.setTimeout(() => {
      animatingRef.current = false
      setOutgoing(null)
    }, 420)
    return () => window.clearTimeout(timer)
  }, [outgoing, index])

  if (images.length === 0) return null

  const currentIndex = Math.min(index, images.length - 1)
  const current = images[currentIndex]
  const previous = outgoing != null ? images[Math.min(outgoing, images.length - 1)] : null
  const many = images.length > 1
  const fitClass = galleryFitClass(fit)
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const usePush = slideEffect === 'push' && !reduceMotion

  function go(nextDirection: -1 | 1) {
    if (images.length < 2) return
    if (usePush && animatingRef.current) return
    const from = indexRef.current
    const next = (from + nextDirection + images.length) % images.length
    if (usePush) {
      animatingRef.current = true
      setDirection(nextDirection)
      setOutgoing(from)
    }
    setIndex(next)
    indexRef.current = next
    setTimerKey((key) => key + 1)
  }

  goRef.current = go

  return (
    <div className="overflow-hidden rounded-2xl bg-black/10" data-testid="image-slider" data-auto-slide={autoSlide ? 'true' : 'false'} data-slide-effect={slideEffect}>
      <div className="relative aspect-[4/3] overflow-hidden bg-black/20">
        {pushing && previous && (
          <img
            src={previous}
            alt=""
            className={`absolute inset-0 h-full w-full ${fitClass} ${direction === 1 ? 'slider-push-out-next' : 'slider-push-out-prev'}`}
            data-testid="image-slider-photo-outgoing"
          />
        )}
        <img
          src={current}
          alt=""
          className={`${pushing ? 'absolute inset-0' : ''} h-full w-full ${fitClass} ${pushing ? (direction === 1 ? 'slider-push-in-next' : 'slider-push-in-prev') : ''}`}
          data-testid="image-slider-photo"
          data-fit={fit}
        />
      </div>
      {many && (
        <div className="flex items-center justify-between gap-3 px-3 py-2">
          <button
            type="button"
            aria-label="Previous image"
            data-testid="image-slider-back"
            className="grid size-11 place-items-center rounded-full text-white"
            style={{ background: accentColor }}
            onClick={() => go(-1)}
          >
            <ChevronLeft size={22} />
          </button>
          <p className="text-sm opacity-80" data-testid="image-slider-count">
            {currentIndex + 1} / {images.length}
          </p>
          <button
            type="button"
            aria-label="Next image"
            data-testid="image-slider-next"
            className="grid size-11 place-items-center rounded-full text-white"
            style={{ background: accentColor }}
            onClick={() => go(1)}
          >
            <ChevronRight size={22} />
          </button>
        </div>
      )}
    </div>
  )
}
