import { createHash } from 'node:crypto'
import { normalizeCompanyName } from '../companies/normalize.js'

/** Lower-cases, removes accents and punctuation, collapses spaces. */
export function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Keeps the scheme, host and path of a link. Drops query, fragment, "www." and trailing slashes. */
export function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url)
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
    const path = parsed.pathname.replace(/\/+$/, '')
    return `${parsed.protocol.toLowerCase()}//${host}${path}`
  } catch {
    return url.trim().toLowerCase()
  }
}

/**
 * Identifies one job, so importing the same listing twice updates it instead of adding a copy.
 * The same company, title, location and apply link always give the same key.
 */
export function normalizeDedupeKey(input: {
  companyName: string
  title: string
  location: string
  applyUrl: string
}): string {
  const parts = [
    normalizeCompanyName(input.companyName),
    normalizeText(input.title),
    normalizeText(input.location),
    normalizeUrl(input.applyUrl),
  ]
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}
