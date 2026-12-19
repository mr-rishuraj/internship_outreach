import { Router } from 'express'
import { z } from 'zod'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { createLocalFileStore, type FileStore } from '../../lib/fileStore.js'
import type { ResumeExtractor } from '../../integrations/gemini/resumeExtractor.js'
import { validate } from '../../middleware/validate.js'
import { sendData } from '../../utils/http.js'
import type { AuthModule } from '../auth/auth.module.js'
import { createResumesRepository } from './resumes.repository.js'
import { createResumesService } from './resumes.service.js'
import { resumeIdParams, updateResumeSchema } from './resumes.schema.js'
import { extractPdfText } from './pdf.js'
import { singlePdf } from './resumes.upload.js'

export interface ResumesModuleDeps {
  db: PrismaClient
  auth: AuthModule
  uploadDir: string
  extractor: ResumeExtractor | null
  /** Overridable in tests. Defaults to local disk. */
  files?: FileStore
}

const uploadFields = z.object({
  label: z.string().trim().min(1).max(60).default('Untitled resume'),
})

export function createResumesRouter(deps: ResumesModuleDeps): Router {
  const service = createResumesService({
    repo: createResumesRepository(deps.db),
    files: deps.files ?? createLocalFileStore(deps.uploadDir),
    extractor: deps.extractor,
    readPdfText: extractPdfText,
  })

  const router = Router()
  router.use(deps.auth.requireAuth)
  const withId = validate({ params: resumeIdParams })
  const idOf = (res: { locals: Record<string, unknown> }) => (res.locals.validatedParams as { id: string }).id

  router.get('/', async (req, res) => {
    sendData(res, await service.list(req.user!.id))
  })

  router.post('/', singlePdf(), validate({ body: uploadFields }), async (req, res) => {
    const file = req.file!
    const created = await service.upload(req.user!.id, {
      label: req.body.label,
      fileName: file.originalname.slice(0, 200),
      data: file.buffer,
    })
    sendData(res, created, 201)
  })

  router.get('/:id', withId, async (req, res) => {
    sendData(res, await service.get(req.user!.id, idOf(res)))
  })

  router.patch('/:id', withId, validate({ body: updateResumeSchema }), async (req, res) => {
    sendData(res, await service.update(req.user!.id, idOf(res), req.body))
  })

  router.post('/:id/reparse', withId, async (req, res) => {
    sendData(res, await service.reparse(req.user!.id, idOf(res)))
  })

  router.post('/:id/primary', withId, async (req, res) => {
    sendData(res, await service.makePrimary(req.user!.id, idOf(res)))
  })

  // Streams the PDF to the signed-in owner only. A signed URL can replace this with object storage.
  router.get('/:id/file', withId, async (req, res) => {
    const pdf = await service.getPdf(req.user!.id, idOf(res))
    const safeName = pdf.fileName.replace(/[^A-Za-z0-9._-]+/g, '_')
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`)
    res.setHeader('Cache-Control', 'private, no-store')
    res.send(pdf.data)
  })

  router.delete('/:id', withId, async (req, res) => {
    await service.remove(req.user!.id, idOf(res))
    sendData(res, { deleted: true })
  })

  return router
}
