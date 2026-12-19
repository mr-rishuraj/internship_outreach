import type { Logger } from 'pino'
import type { RequestHandler } from 'express'

/** Logs one line per finished request: method, path, status, duration, requestId. No bodies, no cookies. */
export function requestLogger(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const startedAt = performance.now()
    res.on('finish', () => {
      logger.info(
        {
          requestId: req.requestId,
          method: req.method,
          // originalUrl, not req.path: Express strips the mount prefix (e.g. /api/v1)
          // from req.path while routing, so req.path would be wrong by the time we log.
          path: req.originalUrl.split('?')[0],
          status: res.statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        },
        'request completed',
      )
    })
    next()
  }
}
