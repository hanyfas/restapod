import { ChevronLeft } from 'lucide-react'
import type { Theme } from '../lib/types'
import { PdfViewer } from './PdfViewer'

export function PdfView({
  pages,
  theme,
  onBack,
  live = false,
}: {
  pages: string[]
  theme: Theme
  onBack: () => void
  live?: boolean
}) {
  const backgroundImage = theme.backgroundImageUrl
    ? `linear-gradient(color-mix(in srgb, ${theme.backgroundColor} 82%, transparent), color-mix(in srgb, ${theme.backgroundColor} 88%, transparent)), url(${theme.backgroundImageUrl})`
    : undefined

  return (
    <article
      data-testid="pdf-page-view"
      className={`relative mx-auto flex w-full max-w-[390px] flex-col overflow-hidden shadow-2xl ${live ? 'min-h-dvh rounded-none sm:min-h-[640px] sm:rounded-[2rem]' : 'min-h-[560px] rounded-[2rem] sm:min-h-[640px]'}`}
      style={{
        backgroundColor: theme.backgroundColor,
        backgroundImage,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: theme.textColor,
      }}
    >
      <div className="flex flex-1 flex-col gap-5 px-5 py-8">
        <button
          type="button"
          data-testid="pdf-view-back"
          className="inline-flex items-center gap-1 self-start rounded-full px-3 py-2 text-sm"
          style={{ background: theme.widgetColor, color: theme.textColor }}
          onClick={onBack}
        >
          <ChevronLeft size={18} />
          Back
        </button>
        <div className="flex flex-1 flex-col justify-center">
          {pages.length > 0 ? (
            <PdfViewer pages={pages} accentColor={theme.accentColor} />
          ) : (
            <p className="text-center text-sm opacity-70" data-testid="pdf-empty">
              No PDF to show yet.
            </p>
          )}
        </div>
      </div>
    </article>
  )
}
