import { createHash, randomBytes } from 'node:crypto'

/** A random, URL-safe token. 32 bytes is 256 bits: impossible to guess. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

/** SHA-256 hex digest. One-way: the database can hold hashes, never the originals. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

/**
 * PKCE (RFC 7636): a secret "verifier" plus its "challenge" (SHA-256, base64url).
 * Google checks that the same verifier that created the challenge is used when
 * exchanging the code, so a stolen authorisation code is useless on its own.
 */
export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomToken(32)
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}
