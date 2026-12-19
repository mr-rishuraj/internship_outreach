import type { Env } from '../../config/env.js'

export interface GoogleConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
}

/**
 * Returns the Google OAuth settings, or null if any of them is missing.
 * Null means "not configured yet", which the login endpoint reports as 503.
 */
export function getGoogleConfig(env: Env): GoogleConfig | null {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_REDIRECT_URI) return null
  return {
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: env.GOOGLE_REDIRECT_URI,
  }
}
