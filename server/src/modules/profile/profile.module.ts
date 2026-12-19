import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { sendData } from '../../utils/http.js'
import { validate } from '../../middleware/validate.js'
import type { AuthModule } from '../auth/auth.module.js'
import { createProfileService } from './profile.service.js'
import { profileInputSchema } from './profile.schema.js'

export function createProfileRouter(deps: { db: PrismaClient; auth: AuthModule }): Router {
  const service = createProfileService(deps.db)
  const router = Router()
  router.use(deps.auth.requireAuth)

  router.get('/', async (req, res) => {
    sendData(res, await service.get(req.user!.id))
  })

  router.put('/', validate({ body: profileInputSchema }), async (req, res) => {
    sendData(res, await service.save(req.user!.id, req.body))
  })

  return router
}
