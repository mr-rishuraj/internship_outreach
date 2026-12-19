import { randomUUID } from 'node:crypto'
import type { FileStore } from '../../lib/fileStore.js'
import type { ResumeExtractor } from '../../integrations/gemini/resumeExtractor.js'
import { ConflictError, ExternalServiceError, NotFoundError, ServiceUnavailableError, ValidationError } from '../../utils/errors.js'
import { isUniqueViolation, type ResumeRow, type ResumesRepository } from './resumes.repository.js'
import type { ProjectInput, UpdateResumeInput } from './resumes.schema.js'

export interface ResumeDto {
  id: string
  label: string
  fileName: string
  fileSize: number
  isPrimary: boolean
  parseStatus: string
  parseError: string | null
  skills: string[]
  projects: ProjectInput[]
  createdAt: string
  updatedAt: string
}

export interface ResumesServiceDeps {
  repo: ResumesRepository
  files: FileStore
  /** null when Gemini is not configured. Uploads still work; extraction is skipped. */
  extractor: ResumeExtractor | null
  /** Reads the text of a PDF. Injected so tests do not depend on the PDF library. */
  readPdfText: (data: Buffer) => Promise<string>
}

export function toResumeDto(row: ResumeRow): ResumeDto {
  return {
    id: row.id,
    label: row.label,
    fileName: row.fileName,
    fileSize: row.fileSize,
    isPrimary: row.isPrimary,
    parseStatus: row.parseStatus,
    parseError: row.parseError,
    skills: row.skills.map((link) => link.skill.name),
    projects: row.projects.map((p) => ({
      name: p.name,
      description: p.description,
      technologies: p.technologies,
      url: p.url,
    })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

const NO_TEXT_MESSAGE = 'No readable text was found in this PDF. Fill the sections in by hand.'
const AI_FAILED_MESSAGE = 'AI extraction failed. Fill the sections in by hand, or try again later.'

/** Every rule about resumes lives here. Routes only translate HTTP to these calls. */
export function createResumesService(deps: ResumesServiceDeps) {
  const { repo, files } = deps

  async function requireResume(userId: string, id: string): Promise<ResumeRow> {
    const row = await repo.findForUser(userId, id)
    if (!row) throw new NotFoundError('Resume not found.')
    return row
  }

  /** Runs AI extraction on text and stores the result. Throws if the AI call fails. */
  async function extractInto(id: string, rawText: string): Promise<void> {
    if (!deps.extractor) throw new ServiceUnavailableError('AI extraction is not configured yet.')
    const result = await deps.extractor.extract(rawText)
    await repo.saveExtraction(id, result)
  }

  return {
    async list(userId: string): Promise<ResumeDto[]> {
      return (await repo.list(userId)).map(toResumeDto)
    },

    async get(userId: string, id: string): Promise<ResumeDto> {
      return toResumeDto(await requireResume(userId, id))
    },

    /**
     * Stores the PDF, reads its text and runs AI extraction. A failure at any step
     * keeps the resume (with a status and message) so the user can fill it in by hand.
     */
    async upload(userId: string, input: { label: string; fileName: string; data: Buffer }): Promise<ResumeDto> {
      const id = randomUUID()
      const storageKey = `users/${userId}/resumes/${id}.pdf`
      await files.save(storageKey, input.data)

      try {
        const rawText = await deps.readPdfText(input.data).catch(() => '')
        const status = !rawText
          ? { parseStatus: 'FAILED' as const, parseError: NO_TEXT_MESSAGE }
          : !deps.extractor
            ? { parseStatus: 'SKIPPED' as const, parseError: null }
            : { parseStatus: 'PENDING' as const, parseError: null }
        const base = { id, userId, label: input.label, fileName: input.fileName, storageKey, fileSize: input.data.length, rawText, ...status }

        // The first resume a user uploads becomes primary. Two first uploads at the same
        // moment can both try; the database refuses the second, which is then saved as non-primary.
        const isFirst = (await repo.countForUser(userId)) === 0
        try {
          await repo.create({ ...base, isPrimary: isFirst })
        } catch (error) {
          if (!isUniqueViolation(error)) throw error
          await repo.create({ ...base, isPrimary: false })
        }

        if (rawText && deps.extractor) {
          try {
            await extractInto(id, rawText)
          } catch {
            await repo.markParseStatus(id, 'FAILED', AI_FAILED_MESSAGE)
          }
        }
      } catch (error) {
        await files.remove(storageKey).catch(() => undefined)
        throw error
      }

      return toResumeDto(await requireResume(userId, id))
    },

    /** Saves edits. Lists replace the whole list. Edited fields are not tracked yet (docs/API.md §6). */
    async update(userId: string, id: string, changes: UpdateResumeInput): Promise<ResumeDto> {
      const updated = await repo.update(userId, id, changes)
      if (!updated) throw new NotFoundError('Resume not found.')
      return toResumeDto(await requireResume(userId, id))
    },

    async reparse(userId: string, id: string): Promise<ResumeDto> {
      const row = await requireResume(userId, id)
      const rawText = await repo.findRawText(userId, id)
      if (!rawText) throw new ValidationError([{ path: 'id', message: 'This resume has no readable text to extract from.' }])
      if (!deps.extractor) throw new ServiceUnavailableError('AI extraction is not configured yet.')
      try {
        await extractInto(row.id, rawText)
      } catch {
        await repo.markParseStatus(row.id, 'FAILED', AI_FAILED_MESSAGE)
        throw new ExternalServiceError(AI_FAILED_MESSAGE)
      }
      return toResumeDto(await requireResume(userId, id))
    },

    async makePrimary(userId: string, id: string): Promise<ResumeDto> {
      try {
        const done = await repo.setPrimary(userId, id)
        if (!done) throw new NotFoundError('Resume not found.')
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new ConflictError('Your primary resume changed at the same moment. Refresh and try again.')
        }
        throw error
      }
      return toResumeDto(await requireResume(userId, id))
    },

    async getPdf(userId: string, id: string): Promise<{ fileName: string; data: Buffer }> {
      const info = await repo.findFileInfo(userId, id)
      if (!info) throw new NotFoundError('Resume not found.')
      return { fileName: info.fileName, data: await files.read(info.storageKey) }
    },

    async remove(userId: string, id: string): Promise<void> {
      const info = await repo.findFileInfo(userId, id)
      if (!info) throw new NotFoundError('Resume not found.')
      await repo.delete(userId, id)
      // The row is gone, so the file is no longer reachable. A leftover file is not a user-facing error.
      await files.remove(info.storageKey).catch(() => undefined)
    },
  }
}

export type ResumesService = ReturnType<typeof createResumesService>
