import { describe, expect, it } from 'vitest'
import { decodeOAuthState, encodeOAuthState } from './oauthState.js'

const value = { state: 'a'.repeat(22), verifier: 'b'.repeat(43) }

describe('OAuth state cookie', () => {
  it('round-trips a state and verifier', () => {
    expect(decodeOAuthState(encodeOAuthState(value))).toEqual(value)
  })

  it('rejects missing, malformed and mis-shaped values without throwing', () => {
    expect(decodeOAuthState(undefined)).toBeNull()
    expect(decodeOAuthState('not base64 json')).toBeNull()
    expect(decodeOAuthState(Buffer.from('{"state":"x"}').toString('base64url'))).toBeNull()
  })
})
