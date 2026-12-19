import { describe, expect, it } from 'vitest'
import { normalizeCompanyName, websiteDomainOf } from './normalize.js'

describe('normalizeCompanyName', () => {
  it('treats "Acme Inc." and "Acme" as the same company', () => {
    expect(normalizeCompanyName('Acme Inc.')).toBe('acme')
    expect(normalizeCompanyName('Acme')).toBe('acme')
  })

  it('removes several legal endings in a row', () => {
    expect(normalizeCompanyName('ACME Pvt. Ltd.')).toBe('acme')
    expect(normalizeCompanyName('Acme Technologies Private Limited')).toBe('acme technologies')
  })

  it('ignores case, accents and punctuation', () => {
    expect(normalizeCompanyName('  Café-Labs, LLC ')).toBe('cafe labs')
  })

  it('reads & as "and" so Research & Dev matches Research and Dev', () => {
    expect(normalizeCompanyName('Research & Dev')).toBe('research and dev')
    expect(normalizeCompanyName('Research and Dev Co.')).toBe('research and dev')
  })

  it('does not strip a suffix that is the whole name', () => {
    expect(normalizeCompanyName('Ltd')).toBe('ltd')
  })

  it('keeps words that are part of the name', () => {
    expect(normalizeCompanyName('Company Labs')).toBe('company labs')
  })
})

describe('websiteDomainOf', () => {
  it('returns the host without www. and in lower case', () => {
    expect(websiteDomainOf('https://www.Acme.io/careers?x=1')).toBe('acme.io')
    expect(websiteDomainOf('https://jobs.acme.io')).toBe('jobs.acme.io')
  })

  it('returns null for empty or unusable text', () => {
    expect(websiteDomainOf(null)).toBeNull()
    expect(websiteDomainOf('')).toBeNull()
    expect(websiteDomainOf('not a url')).toBeNull()
  })
})
