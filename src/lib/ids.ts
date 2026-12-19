const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'

export function makeSlug(length = 8): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
}

export const slugPattern = /^[a-z0-9-]{3,32}$/

export function safeFileName(name: string): string {
  const cleaned = name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '')
  return cleaned.slice(0, 60) || 'file'
}
