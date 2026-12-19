import type { Response } from 'express'
import type { ErrorDetail } from './errors.js'

/** Success envelope: { data, meta: { requestId } }. Every success response uses it. */
export function sendData<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ data, meta: { requestId: res.req.requestId } })
}

/** Error envelope: { error: { code, message, details?, requestId } }. */
export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: ErrorDetail[],
): void {
  res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      requestId: res.req.requestId,
    },
  })
}
