import type { RequestHandler } from 'express'
import { SESSION_COOKIE } from '../../utils/cookies.js'
import { UnauthorizedError } from '../../utils/errors.js'
import type { AuthService } from './auth.service.js'

/**
 * Protects a route: needs a valid, unexpired session cookie.
 * On success, the signed-in user is available as req.user.
 */
export function createRequireAuth(service: AuthService): RequestHandler {
  return async (req, _res, next) => {
    const token = req.cookies?.[SESSION_COOKIE]
    if (typeof token !== 'string' || token.length === 0) return next(new UnauthorizedError())

    const user = await service.getUserForToken(token)
    if (!user) return next(new UnauthorizedError())

    req.user = user
    next()
  }
}
