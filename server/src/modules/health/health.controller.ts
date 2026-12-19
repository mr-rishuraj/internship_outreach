import type { RequestHandler } from 'express'
import { sendData } from '../../utils/http.js'
import { getHealth } from './health.service.js'

/** Controllers only translate HTTP to a service call and back. */
export const healthCheck: RequestHandler = (_req, res) => {
  sendData(res, getHealth())
}
