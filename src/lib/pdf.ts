import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { maxPdfPages } from './widgets'

GlobalWorkerOptions.workerSrc = workerSrc

export async function renderPdfPages(file: File): Promise<Blob[]> {
  const data = new Uint8Array(await file.arrayBuffer())
  const task = getDocument({ data })
  try {
    const doc = await task.promise
    if (doc.numPages > maxPdfPages) {
      throw new Error(`PDF must be ${maxPdfPages} pages or fewer.`)
    }
    const pages: Blob[] = []
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number)
      const base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: Math.min(2, 1200 / base.width) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await page.render({ canvas, viewport }).promise
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((next) => (next ? resolve(next) : reject(new Error('Could not prepare this PDF.'))), 'image/jpeg', 0.86)
      })
      pages.push(blob)
    }
    return pages
  } finally {
    await task.destroy()
  }
}
