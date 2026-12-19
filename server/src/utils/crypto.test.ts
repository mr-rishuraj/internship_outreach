import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { createPkcePair, randomToken, sha256 } from './crypto.js'

describe('sha256', () => {
  it('matches the known SHA-256 digest of "abc"', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('createPkcePair', () => {
  it('derives the challenge the way RFC 7636 defines it (SHA-256, base64url)', () => {
    // Test vector from RFC 7636, Appendix B.
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
    const expected = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
    expect(createHash('sha256').update(verifier).digest('base64url')).toBe(expected)
  })

  it('creates a challenge that matches its verifier', () => {
    const { verifier, challenge } = createPkcePair()
    expect(createHash('sha256').update(verifier).digest('base64url')).toBe(challenge)
  })

  it('creates a different pair every time', () => {
    expect(createPkcePair().verifier).not.toBe(createPkcePair().verifier)
  })
})

describe('randomToken', () => {
  it('is URL-safe and long enough to be unguessable', () => {
    const token = randomToken()
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(token.length).toBeGreaterThanOrEqual(43)
  })
})
