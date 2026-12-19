import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { validate } from '../../middleware/validate.js'
import { sendData } from '../../utils/http.js'
import type { AuthModule } from '../auth/auth.module.js'
import { createMatchingService } from '../matching/matching.service.js'
import { createJobsRepository } from './jobs.repository.js'
import { createJobsService } from './jobs.service.js'
import { jobIdParams, jobInputSchema, jobListQuery, jobPatchSchema, matchQuery, recommendationQuery } from './jobs.schema.js'
import { singleCsv } from './jobs.upload.js'

export function createJobsRouters(deps: { db: PrismaClient; auth: AuthModule }) {
  const repo = createJobsRepository(deps.db)
  const service = createJobsService({ repo, db: deps.db })
  const matching = createMatchingService({ db: deps.db, repo })
  const idOf = (res: { locals: Record<string, unknown> }) => (res.locals.validatedParams as { id: string }).id
  const withId = validate({ params: jobIdParams })

  const jobs = Router()
  jobs.use(deps.auth.requireAuth)

  jobs.get('/', validate({ query: jobListQuery }), async (req, res) => {
    sendData(res, await service.list(req.user!.id, res.locals.validatedQuery as never))
  })
  jobs.post('/', validate({ body: jobInputSchema }), async (req, res) => {
    sendData(res, await service.create(req.user!.id, req.body), 201)
  })
  // Must come before /:id so "import" is not read as an id.
  jobs.post('/import', singleCsv(), async (req, res) => {
    const dryRun = req.query.dryRun === 'true'
    const text = req.file!.buffer.toString('utf8')
    sendData(res, await service.importCsv(req.user!.id, text, dryRun))
  })
  jobs.get('/:id', withId, async (req, res) => {
    sendData(res, await service.get(req.user!.id, idOf(res)))
  })
  jobs.patch('/:id', withId, validate({ body: jobPatchSchema }), async (req, res) => {
    sendData(res, await service.update(req.user!.id, idOf(res), req.body))
  })
  jobs.delete('/:id', withId, async (req, res) => {
    await service.remove(req.user!.id, idOf(res))
    sendData(res, { deleted: true })
  })
  jobs.put('/:id/bookmark', withId, async (req, res) => {
    sendData(res, await service.setBookmark(req.user!.id, idOf(res), true))
  })
  jobs.delete('/:id/bookmark', withId, async (req, res) => {
    sendData(res, await service.setBookmark(req.user!.id, idOf(res), false))
  })
  jobs.get('/:id/match', withId, validate({ query: matchQuery }), async (req, res) => {
    const { resumeId } = res.locals.validatedQuery as { resumeId: string }
    sendData(res, await matching.forJob(req.user!.id, idOf(res), resumeId))
  })

  const recommendations = Router()
  recommendations.use(deps.auth.requireAuth)
  recommendations.get('/recommendations', validate({ query: recommendationQuery }), async (req, res) => {
    const query = res.locals.validatedQuery as { resumeId?: string; limit: number }
    sendData(res, await matching.recommendations(req.user!.id, query.resumeId, query.limit))
  })

  return { jobs, matching: recommendations }
}
