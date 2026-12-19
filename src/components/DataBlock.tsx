interface DataBlockProps {
  label: string
  value: string
  preview?: boolean
}

export function DataBlock({ label, value, preview = false }: DataBlockProps) {
  const shown = value || (preview ? 'Code identifier' : 'No code identifier')
  return (
    <section className="rounded-2xl bg-black/10 px-4 py-4" data-testid="data-block" data-code={value}>
      <p className="text-sm opacity-70">{label}</p>
      <p className="mt-1 font-display text-3xl leading-none">{shown}</p>
    </section>
  )
}
