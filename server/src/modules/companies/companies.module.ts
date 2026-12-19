import { Router } from 'express'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { validate } from '../../middleware/validate.js'
import { sendData } from '../../utils/http.js'
import type { AuthModule } from '../auth/auth.module.js'
import { createCompaniesRepository } from './companies.repository.js'
import { createCompaniesService } from './companies.service.js'
import {
  companyInputSchema,
  companyListQuery,
  companyPatchSchema,
  contactInputSchema,
  contactPatchSchema,
  idParams,
  noteInputSchema,
} from './companies.schema.js'

/** Three routers: companies (with their contacts and notes), contacts, and notes. */
export function createCompaniesRouters(deps: { db: PrismaClient; auth: AuthModule }) {
  const service = createCompaniesService(createCompaniesRepository(deps.db))
  const idOf = (res: { locals: Record<string, unknown> }) => (res.locals.validatedParams as { id: string }).id
  const withId = validate({ params: idParams })

  const companies = Router()
  companies.use(deps.auth.requireAuth)
  companies.get('/', validate({ query: companyListQuery }), async (req, res) => {
    sendData(res, await service.list(req.user!.id, res.locals.validatedQuery as never))
  })
  companies.post('/', validate({ body: companyInputSchema }), async (req, res) => {
    sendData(res, await service.create(req.user!.id, req.body), 201)
  })
  companies.get('/:id', withId, async (req, res) => {
    sendData(res, await service.get(req.user!.id, idOf(res)))
  })
  companies.patch('/:id', withId, validate({ body: companyPatchSchema }), async (req, res) => {
    sendData(res, await service.update(req.user!.id, idOf(res), req.body))
  })
  companies.delete('/:id', withId, async (req, res) => {
    await service.remove(req.user!.id, idOf(res))
    sendData(res, { deleted: true })
  })
  companies.get('/:id/contacts', withId, async (req, res) => {
    sendData(res, await service.listContacts(req.user!.id, idOf(res)))
  })
  companies.post('/:id/contacts', withId, validate({ body: contactInputSchema }), async (req, res) => {
    sendData(res, await service.addContact(req.user!.id, idOf(res), req.body), 201)
  })
  companies.get('/:id/notes', withId, async (req, res) => {
    sendData(res, await service.listNotes(req.user!.id, idOf(res)))
  })
  companies.post('/:id/notes', withId, validate({ body: noteInputSchema }), async (req, res) => {
    sendData(res, await service.addNote(req.user!.id, idOf(res), req.body), 201)
  })

  const contacts = Router()
  contacts.use(deps.auth.requireAuth)
  contacts.patch('/:id', withId, validate({ body: contactPatchSchema }), async (req, res) => {
    sendData(res, await service.updateContact(req.user!.id, idOf(res), req.body))
  })
  contacts.delete('/:id', withId, async (req, res) => {
    await service.removeContact(req.user!.id, idOf(res))
    sendData(res, { deleted: true })
  })

  const notes = Router()
  notes.use(deps.auth.requireAuth)
  notes.delete('/:id', withId, async (req, res) => {
    await service.removeNote(req.user!.id, idOf(res))
    sendData(res, { deleted: true })
  })

  return { companies, contacts, notes }
}
