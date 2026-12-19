import type { RequestHandler } from 'express'
import type { Logger } from 'pino'
import type { Env } from '../../config/env.js'
import { createPkcePair, randomToken } from '../../utils/crypto.js'
import { cookieBase, SESSION_COOKIE, STATE_COOKIE } from '../../utils/cookies.js'
import { ServiceUnavailableError, UnauthorizedError } from '../../utils/errors.js'
import { sendData } from '../../utils/http.js'
import { decodeOAuthState, encodeOAuthState } from '../../utils/oauthState.js'
import { SESSION_TTL_MS, type AuthService } from './auth.service.js'

const LOGIN_STATE_TTL_MS = 10 * 60 * 1000

export interface AuthControllerDeps {
  env: Env
  logger: Logger
  service: AuthService
  googleConfigured: boolean
}

/** Step 1: send the browser to Google, remembering our secret state and PKCE verifier. */
export function googleLogin(deps: AuthControllerDeps): RequestHandler {
  return (_req, res) => {
    if (!deps.googleConfigured) {
      throw new ServiceUnavailableError('Google sign-in is not configured yet.')
    }

    const state = randomToken(16)
    const { verifier, challenge } = createPkcePair()

    res.cookie(STATE_COOKIE, encodeOAuthState({ state, verifier }), {
      ...cookieBase(deps.env),
      maxAge: LOGIN_STATE_TTL_MS,
    })
    res.redirect(deps.service.authorizationUrl(state, challenge))
  }
}

/**
 * Step 2: Google sends the browser back here. Failures send the user to the
 * login page with a short reason code (the page shows a friendly message).
 * A browser cannot read a JSON error from a redirect, so these are redirects, not 4xx responses.
 */
export function googleCallback(deps: AuthControllerDeps): RequestHandler {
  return async (req, res) => {
    const frontend = deps.env.FRONTEND_ORIGIN
    const failWith = (reason: string) => res.redirect(`${frontend}/login?error=${reason}`)

    const stored = decodeOAuthState(req.cookies?.[STATE_COOKIE])
    // The state cookie is single-use: clear it whatever happens next.
    res.clearCookie(STATE_COOKIE, cookieBase(deps.env))

    if (typeof req.query.error === 'string') return failWith('google_denied')
    if (!stored || req.query.state !== stored.state) return failWith('invalid_state')
    if (typeof req.query.code !== 'string') return failWith('invalid_request')

    try {
      const result = await deps.service.completeGoogleLogin(
        req.query.code,
        stored.verifier,
        req.get('user-agent')?.slice(0, 255),
      )
      if (!result.ok) return failWith(result.reason)

      res.cookie(SESSION_COOKIE, result.sessionToken, { ...cookieBase(deps.env), maxAge: SESSION_TTL_MS })
      res.redirect(`${frontend}/`)
    } catch (error) {
      deps.logger.error({ err: error, requestId: req.requestId }, 'google sign-in failed')
      failWith('google_error')
    }
  }
}

/** The signed-in user, for the frontend to decide what to show. */
export function currentUser(): RequestHandler {
  return (req, res) => {
    if (!req.user) throw new UnauthorizedError()
    sendData(res, req.user)
  }
}

/** Ends the session on the server and clears the cookie. Safe to call when already signed out. */
export function logout(deps: AuthControllerDeps): RequestHandler {
  return async (req, res) => {
    const token = req.cookies?.[SESSION_COOKIE]
    if (typeof token === 'string' && token.length > 0) await deps.service.signOut(token)
    res.clearCookie(SESSION_COOKIE, cookieBase(deps.env))
    sendData(res, { loggedOut: true })
  }
}
