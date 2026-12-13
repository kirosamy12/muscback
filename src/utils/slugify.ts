export function slugify(text: string): string {
  if (!text?.trim()) return `item-${Date.now()}`

  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\u0621-\u064Aa-z0-9\-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    || `item-${Date.now()}`
}

export function ensureUniqueSlug(base: string, suffix: string | number): string {
  return `${slugify(base)}-${suffix}`
}
