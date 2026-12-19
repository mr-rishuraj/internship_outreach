import express, { type Express } from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { apiRouter } from './routes/index.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { requestId } from './middleware/requestId.js'
import { requestLogger } from './middleware/requestLogger.js'

/**
 * Builds the Express app without starting it. Tests import this directly
 * and call it with supertest, without opening a real port.
 *
 * Order matters: each middleware runs for every request before the next one.
 */
export function createApp({ logger }: { logger: Logger }): Express {
  const app = express()

  app.use(requestId)
  app.use(helmet())
  app.use(requestLogger(logger))
  app.use(express.json({ limit: '100kb' }))

  app.use('/api/v1', apiRouter)

  app.use(notFound)
  app.use(errorHandler(logger))

  return app
}
