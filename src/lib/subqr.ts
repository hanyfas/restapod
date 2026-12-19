import type { SubQr } from './types'

export const maxSubQrs = 40
export const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,31}$/

export function normalizeIdentifier(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function validIdentifier(value: string): boolean {
  return identifierPattern.test(normalizeIdentifier(value))
}

export function pageSubQrs(value: unknown): SubQr[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const next: SubQr[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const id = String((item as SubQr).id ?? '').trim()
    const identifier = normalizeIdentifier(String((item as SubQr).identifier ?? ''))
    const key = identifier.toLowerCase()
    if (!id || !validIdentifier(identifier) || seen.has(key)) continue
    seen.add(key)
    next.push({ id, identifier })
    if (next.length >= maxSubQrs) break
  }
  return next
}

export function readCodeIdentifier(search: string): string {
  const identifier = normalizeIdentifier(new URLSearchParams(search).get('code') ?? '')
  return validIdentifier(identifier) ? identifier : ''
}

export function publicPagePath(slug: string, identifier = '', extra = ''): string {
  const path = extra ? `/p/${slug}/${extra}` : `/p/${slug}`
  return identifier ? `${path}?code=${encodeURIComponent(identifier)}` : path
}

export function publicPageUrl(origin: string, slug: string, identifier = ''): string {
  return `${origin}${publicPagePath(slug, identifier)}`
}

export function dataSource(widget: { config?: { dataSource?: string } } | null | undefined): 'code' {
  return widget?.config?.dataSource === 'code' ? 'code' : 'code'
}
