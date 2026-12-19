import { Router } from 'express'
import type { Logger } from 'pino'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { validate } from '../../middleware/validate.js'
import { sendData } from '../../utils/http.js'
import type { AuthModule } from '../auth/auth.module.js'
import { createJobsRepository } from '../jobs/jobs.repository.js'
import { listRunsQuerySchema, runIngestionSchema, type RunIngestionInput } from './ingestion.schema.js'
import { createIngestionService } from './ingestion.service.js'

export function createIngestionRouter(deps: { db: PrismaClient; auth: AuthModule; logger: Logger }): Router {
  const jobsRepo = createJobsRepository(deps.db)
  const service = createIngestionService({ db: deps.db, jobsRepo, logger: deps.logger })

  const router = Router()
  router.use(deps.auth.requireAuth)

  router.get('/sources', async (_req, res) => {
    sendData(res, await service.listSources())
  })

  router.get('/runs', validate({ query: listRunsQuerySchema }), async (_req, res) => {
    const { limit } = res.locals.validatedQuery as { limit: number }
    sendData(res, await service.listRuns(limit))
  })

  router.post('/run', validate({ body: runIngestionSchema }), async (req, res) => {
    sendData(res, await service.run(req.user!.id, req.body as RunIngestionInput))
  })

  return router
}
