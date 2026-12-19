import type { RequestHandler } from 'express'
import { AppError } from '../utils/errors.js'

const STATE_CHANGING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * CSRF defence, second layer (the first is SameSite=Lax on the cookie).
 * Every state-changing request must come from our own frontend origin.
 * Browsers always send an Origin header on these requests; if it is missing or
 * different, the request is refused.
 */
export function originCheck(allowedOrigin: string): RequestHandler {
  return (req, _res, next) => {
    if (!STATE_CHANGING.has(req.method)) return next()
    if (req.get('origin') === allowedOrigin) return next()
    next(new AppError(403, 'FORBIDDEN_ORIGIN', 'This request did not come from the application.'))
  }
}
