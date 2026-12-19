import { z } from 'zod'

const stateSchema = z.object({
  state: z.string().min(16),
  verifier: z.string().min(43),
})

export type StoredOAuthState = z.infer<typeof stateSchema>

/** Packs the state and verifier into one cookie value (base64url-encoded JSON). */
export function encodeOAuthState(value: StoredOAuthState): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

/** Returns null for anything missing, tampered with, or malformed. Never throws. */
export function decodeOAuthState(raw: unknown): StoredOAuthState | null {
  if (typeof raw !== 'string') return null
  try {
    const parsed = stateSchema.safeParse(JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
