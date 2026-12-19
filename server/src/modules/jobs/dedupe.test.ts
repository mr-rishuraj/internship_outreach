import { describe, expect, it } from 'vitest'
import { normalizeDedupeKey, normalizeUrl } from './dedupe.js'

const base = {
  companyName: 'Acme Inc.',
  title: 'Backend Intern',
  location: 'Bengaluru, India',
  applyUrl: 'https://acme.io/careers/backend-intern',
}

describe('normalizeDedupeKey', () => {
  it('gives the same key for small differences in spelling and punctuation', () => {
    const variant = {
      companyName: 'ACME',
      title: '  backend   intern ',
      location: 'Bengaluru India',
      applyUrl: 'https://www.acme.io/careers/backend-intern/?utm_source=x#top',
    }
    expect(normalizeDedupeKey(variant)).toBe(normalizeDedupeKey(base))
  })

  it('gives a different key when the role or the apply link is different', () => {
    expect(normalizeDedupeKey({ ...base, title: 'Frontend Intern' })).not.toBe(normalizeDedupeKey(base))
    expect(normalizeDedupeKey({ ...base, applyUrl: 'https://acme.io/careers/other' })).not.toBe(normalizeDedupeKey(base))
  })

  it('returns a 64-character hex string', () => {
    expect(normalizeDedupeKey(base)).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('normalizeUrl', () => {
  it('drops query, fragment, www and trailing slash', () => {
    expect(normalizeUrl('https://WWW.Acme.io/jobs/1/?a=b#x')).toBe('https://acme.io/jobs/1')
  })

  it('returns a cleaned string for text that is not a URL', () => {
    expect(normalizeUrl(' Not A URL ')).toBe('not a url')
  })
})
