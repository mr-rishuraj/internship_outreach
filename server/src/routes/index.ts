import { Router } from 'express'
import { healthRouter } from '../modules/health/health.routes.js'
import type { AuthModule } from '../modules/auth/auth.module.js'
import type { PrismaClient } from '../generated/prisma/client.js'
import type { Env } from '../config/env.js'
import type { ResumeExtractor } from '../integrations/gemini/resumeExtractor.js'
import { createProfileRouter } from '../modules/profile/profile.module.js'
import { createResumesRouter } from '../modules/resumes/resumes.module.js'
import { createCompaniesRouters } from '../modules/companies/companies.module.js'
import { createJobsRouters } from '../modules/jobs/jobs.module.js'

/**
 * All API routes, mounted under /api/v1 by app.ts. Add each new module here.
 */
export function createApiRouter(deps: {
  auth: AuthModule
  db: PrismaClient
  env: Env
  extractor: ResumeExtractor | null
}): Router {
  const router = Router()
  router.use('/health', healthRouter)
  router.use('/auth', deps.auth.router)
  router.use('/profile', createProfileRouter({ db: deps.db, auth: deps.auth }))
  const companies = createCompaniesRouters({ db: deps.db, auth: deps.auth })
  router.use('/companies', companies.companies)
  router.use('/contacts', companies.contacts)
  router.use('/notes', companies.notes)
  const jobs = createJobsRouters({ db: deps.db, auth: deps.auth })
  router.use('/jobs', jobs.jobs)
  router.use('/matching', jobs.matching)
  router.use(
    '/resumes',
    createResumesRouter({ db: deps.db, auth: deps.auth, uploadDir: deps.env.UPLOAD_DIR, extractor: deps.extractor }),
  )
  return router
}
