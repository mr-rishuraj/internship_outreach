import type { CookieOptions } from 'express'
import type { Env } from '../config/env.js'

/** Cookie holding the signed-in session token. Read by the server only. */
export const SESSION_COOKIE = 'sid'
/** Short-lived cookie that holds the OAuth state and PKCE verifier between login and callback. */
export const STATE_COOKIE = 'oauth_state'

/**
 * HttpOnly: JavaScript in the page cannot read it (protects against XSS theft).
 * SameSite=Lax: the browser does not send it on cross-site POSTs (CSRF defence).
 * Secure: only over HTTPS. Turned on in production; local development uses http://localhost.
 */
export function cookieBase(env: Pick<Env, 'NODE_ENV'>): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  }
}
