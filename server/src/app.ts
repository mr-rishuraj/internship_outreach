import express, { type Express } from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import type { Logger } from 'pino'
import type { Env } from './config/env.js'
import type { PrismaClient } from './generated/prisma/client.js'
import type { GoogleGateway } from './integrations/google/oauth.js'
import { createAuthModule } from './modules/auth/auth.module.js'
import { createApiRouter } from './routes/index.js'
import { createGeminiExtractor, type ResumeExtractor } from './integrations/gemini/resumeExtractor.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { originCheck } from './middleware/originCheck.js'
import { requestId } from './middleware/requestId.js'
import { requestLogger } from './middleware/requestLogger.js'

export interface AppDeps {
  env: Env
  logger: Logger
  db: PrismaClient
  /** null when Google sign-in is not configured. */
  google: GoogleGateway | null
  /** null when Gemini is not configured. Resume uploads then skip AI extraction. */
  extractor?: ResumeExtractor | null
}

/**
 * Builds the Express app without starting it. Tests call this with a test
 * database and a fake Google gateway.
 *
 * Order matters: each middleware runs for every request before the next one.
 */
/** Uses Gemini only when a key is configured. */
function defaultExtractor(env: Env): ResumeExtractor | null {
  return env.GEMINI_API_KEY ? createGeminiExtractor({ apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL }) : null
}

export function createApp(deps: AppDeps): Express {
  const app = express()

  app.use(requestId)
  app.use(helmet())
  app.use(requestLogger(deps.logger))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())

  const auth = createAuthModule(deps)

  const extractor = deps.extractor !== undefined ? deps.extractor : defaultExtractor(deps.env)
  app.use(
    '/api/v1',
    originCheck(deps.env.FRONTEND_ORIGIN),
    createApiRouter({ auth, db: deps.db, env: deps.env, extractor, logger: deps.logger }),
  )

  app.use(notFound)
  app.use(errorHandler(deps.logger))

  return app
}
