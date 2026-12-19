import type { ErrorRequestHandler, RequestHandler } from 'express'
import type { Logger } from 'pino'
import { AppError } from '../utils/errors.js'
import { sendError } from '../utils/http.js'

/** Last stop for every error. Turns errors into the error envelope. Never sends stack traces. */
export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, req, res, next) => {
    // If a response has already started, Express must close the connection itself.
    if (res.headersSent) return next(err)

    if (err instanceof AppError) {
      if (err.statusCode >= 500) logger.error({ err, requestId: req.requestId }, err.message)
      sendError(res, err.statusCode, err.code, err.message, err.details)
      return
    }

    // Errors from express.json() when the request body is bad.
    const type = typeof err === 'object' && err !== null && 'type' in err ? String(err.type) : ''
    if (type === 'entity.parse.failed') {
      return sendError(res, 400, 'INVALID_JSON', 'The request body is not valid JSON.')
    }
    if (type === 'entity.too.large') {
      return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.')
    }

    logger.error({ err, requestId: req.requestId }, 'unhandled error')
    sendError(res, 500, 'INTERNAL_ERROR', 'Something went wrong. The problem has been logged.')
  }
}

/** Matches any route that no earlier handler answered. */
export const notFound: RequestHandler = (req, res) => {
  sendError(res, 404, 'NOT_FOUND', `No route for ${req.method} ${req.path}.`)
}
