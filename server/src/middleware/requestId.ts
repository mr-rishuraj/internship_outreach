import { randomUUID } from 'node:crypto'
import type { RequestHandler } from 'express'

/** Gives every request a unique ID and echoes it back in the X-Request-Id header. */
export const requestId: RequestHandler = (req, res, next) => {
  req.requestId = `req_${randomUUID()}`
  res.setHeader('X-Request-Id', req.requestId)
  next()
}
