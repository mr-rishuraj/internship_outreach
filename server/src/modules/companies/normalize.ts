/**
 * Pure helpers for duplicate detection. No database, no HTTP, so they are easy to test.
 */

/** Legal endings that do not tell two companies apart. Removed from the end of a name only. */
const LEGAL_SUFFIXES = new Set([
  'inc', 'incorporated', 'llc', 'ltd', 'limited', 'pvt', 'private', 'corp', 'corporation',
  'co', 'company', 'gmbh', 'plc', 'llp', 'ag', 'sa', 'bv',
])

/**
 * "Acme Inc." and "Acme" are the same company. Steps:
 *  1. Remove accents and lower-case.
 *  2. "&" becomes "and"; punctuation becomes spaces.
 *  3. Drop legal suffixes from the end, one at a time ("Acme Pvt. Ltd." -> "acme").
 * If dropping suffixes would leave nothing (the name is just "Ltd"), keep the original words.
 */
export function normalizeCompanyName(name: string): string {
  const words = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  const kept = [...words]
  while (kept.length > 1 && LEGAL_SUFFIXES.has(kept[kept.length - 1])) kept.pop()
  return (kept.length > 0 ? kept : words).join(' ')
}

/**
 * The host of a website, lower-cased, without "www.".
 * Returns null when the text is not a usable web address.
 */
export function websiteDomainOf(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const host = new URL(url).hostname.toLowerCase()
    return host.startsWith('www.') ? host.slice(4) : host || null
  } catch {
    return null
  }
}
