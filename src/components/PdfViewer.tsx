import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function PdfViewer({ pages, accentColor }: { pages: string[]; accentColor: string }) {
  const [index, setIndex] = useState(0)
  if (pages.length === 0) return null

  const current = Math.min(index, pages.length - 1)
  const many = pages.length > 1

  function move(direction: -1 | 1) {
    setIndex((value) => Math.min(pages.length - 1, Math.max(0, value + direction)))
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-black/10" data-testid="pdf-viewer">
      <img
        src={pages[current]}
        alt=""
        className="block w-full bg-white"
        data-testid="pdf-page"
        data-page={current + 1}
      />
      {many && (
        <div className="flex items-center justify-between gap-3 px-3 py-2">
          <button
            type="button"
            aria-label="Previous page"
            data-testid="pdf-back"
            disabled={current <= 0}
            className="grid size-11 place-items-center rounded-full text-white disabled:opacity-40"
            style={{ background: accentColor }}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={22} />
          </button>
          <p className="text-sm opacity-80" data-testid="pdf-count">
            {current + 1} / {pages.length}
          </p>
          <button
            type="button"
            aria-label="Next page"
            data-testid="pdf-next"
            disabled={current >= pages.length - 1}
            className="grid size-11 place-items-center rounded-full text-white disabled:opacity-40"
            style={{ background: accentColor }}
            onClick={() => move(1)}
          >
            <ChevronRight size={22} />
          </button>
        </div>
      )}
    </div>
  )
}
