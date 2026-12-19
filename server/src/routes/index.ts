import { Router } from 'express'
import { healthRouter } from '../modules/health/health.routes.js'

/** All API routes, mounted under /api/v1 by app.ts. Add each new module here. */
export const apiRouter = Router()

apiRouter.use('/health', healthRouter)
