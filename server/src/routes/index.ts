import { Router } from 'express'
import { healthRouter } from '../modules/health/health.routes.js'
import type { AuthModule } from '../modules/auth/auth.module.js'

/**
 * All API routes, mounted under /api/v1 by app.ts. Add each new module here.
 */
export function createApiRouter(modules: { auth: AuthModule }): Router {
  const router = Router()
  router.use('/health', healthRouter)
  router.use('/auth', modules.auth.router)
  return router
}
