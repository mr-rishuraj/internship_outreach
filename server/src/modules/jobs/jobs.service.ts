import type { Prisma, PrismaClient } from '../../generated/prisma/client.js'
import { NotFoundError, AppError, ValidationError } from '../../utils/errors.js'
import { normalizeDedupeKey } from './dedupe.js'
import type { JobRow, JobsRepository } from './jobs.repository.js'
import type { JobInput, JobListQuery, JobPatch } from './jobs.schema.js'
import { importJobsCsv, type ImportSummary } from './jobs.import.js'

export interface JobDto {
  id: string
  company: { id: string; name: string }
  title: string
  description: string
  location: string
  remoteType: string
  employmentType: string
  roleType: string
  experienceMinYears: number
  experienceMaxYears: number
  stipendMin: number | null
  stipendMax: number | null
  currency: string
  skills: string[]
  applyUrl: string
  sourceUrl: string
  status: string
  firstSeenAt: string
  lastVerifiedAt: string | null
  bookmarked: boolean
}

export interface JobPageDto {
  items: JobDto[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export function toJobDto(row: JobRow): JobDto {
  return {
    id: row.id,
    company: row.company,
    title: row.title,
    description: row.description,
    location: row.location,
    remoteType: row.remoteType,
    employmentType: row.employmentType,
    roleType: row.roleType,
    experienceMinYears: row.experienceMinYears ?? 0,
    experienceMaxYears: row.experienceMaxYears ?? 0,
    stipendMin: row.stipendMin,
    stipendMax: row.stipendMax,
    currency: row.currency,
    skills: row.skills.map((link) => link.skill.name),
    applyUrl: row.applyUrl,
    sourceUrl: row.sourceUrl ?? '',
    status: row.status,
    firstSeenAt: row.firstSeenAt.toISOString(),
    lastVerifiedAt: row.lastVerifiedAt?.toISOString() ?? null,
    bookmarked: row.bookmarks.length > 0,
  }
}

export class DuplicateJobError extends AppError {
  constructor(existingId: string) {
    super(409, 'DUPLICATE_JOB', 'This job is already in your list.', [{ path: 'existingId', message: existingId }])
  }
}

/** Turns list query parameters into a database filter. Every filter is optional. */
export function jobWhere(query: JobListQuery, userId: string): Prisma.JobPostingWhereInput {
  const and: Prisma.JobPostingWhereInput[] = []
  if (query.q) {
    and.push({
      OR: [
        { title: { contains: query.q, mode: 'insensitive' } },
        { company: { name: { contains: query.q, mode: 'insensitive' } } },
      ],
    })
  }
  if (query.location) and.push({ location: { contains: query.location, mode: 'insensitive' } })
  if (query.remoteType) and.push({ remoteType: query.remoteType })
  if (query.roleType) and.push({ roleType: query.roleType })
  if (query.status) and.push({ status: query.status })
  if (query.companyId) and.push({ companyId: query.companyId })
  if (query.skill) and.push({ skills: { some: { skill: { key: query.skill.toLowerCase() } } } })
  if (query.stipendMin !== undefined) {
    // A job qualifies when its best stipend (max, or min if no max) reaches the wanted amount.
    and.push({
      OR: [{ stipendMax: { gte: query.stipendMin } }, { stipendMax: null, stipendMin: { gte: query.stipendMin } }],
    })
  }
  if (query.bookmarked === 'true') and.push({ bookmarks: { some: { userId } } })
  if (query.bookmarked === 'false') and.push({ bookmarks: { none: { userId } } })
  return and.length > 0 ? { AND: and } : {}
}

export function createJobsService(deps: { repo: JobsRepository; db: PrismaClient }) {
  const { repo, db } = deps

  async function requireJob(userId: string, id: string): Promise<JobRow> {
    const row = await repo.findForUser(userId, id)
    if (!row) throw new NotFoundError('Job not found.')
    return row
  }

  async function requireOwnedCompany(userId: string, companyId: string): Promise<{ id: string; name: string }> {
    const company = await db.company.findFirst({ where: { id: companyId, userId }, select: { id: true, name: true } })
    if (!company) throw new ValidationError([{ path: 'body.companyId', message: 'Choose one of your companies.' }])
    return company
  }

  return {
    async list(userId: string, query: JobListQuery): Promise<JobPageDto> {
      const { items, total } = await repo.list(userId, jobWhere(query, userId), query.page, query.pageSize)
      return {
        items: items.map(toJobDto),
        total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
      }
    },

    async get(userId: string, id: string): Promise<JobDto> {
      return toJobDto(await requireJob(userId, id))
    },

    async create(userId: string, input: JobInput): Promise<JobDto> {
      const company = await requireOwnedCompany(userId, input.companyId)
      const dedupeKey = normalizeDedupeKey({ companyName: company.name, title: input.title, location: input.location, applyUrl: input.applyUrl })
      const duplicate = await repo.findDuplicate(userId, dedupeKey)
      if (duplicate) throw new DuplicateJobError(duplicate.id)

      const { skills, ...fields } = input
      const sourceId = await repo.ensureSource('Manual', 'MANUAL')
      const id = await repo.create(userId, { ...fields, dedupeKey, sourceId }, skills)
      return toJobDto(await requireJob(userId, id))
    },

    async update(userId: string, id: string, patch: JobPatch): Promise<JobDto> {
      const current = await requireJob(userId, id)
      const { skills, markVerified, ...fields } = patch
      const companyId = fields.companyId ?? current.companyId
      const company = await requireOwnedCompany(userId, companyId)

      // Re-check duplicates only if something that makes up the key changed.
      const title = fields.title ?? current.title
      const location = fields.location ?? current.location
      const applyUrl = fields.applyUrl ?? current.applyUrl
      const dedupeKey = normalizeDedupeKey({ companyName: company.name, title, location, applyUrl })
      if (dedupeKey !== current.dedupeKey) {
        const duplicate = await repo.findDuplicate(userId, dedupeKey, id)
        if (duplicate) throw new DuplicateJobError(duplicate.id)
      }

      await repo.update(
        id,
        {
          ...fields,
          dedupeKey,
          ...(markVerified ? { lastVerifiedAt: new Date() } : {}),
        },
        skills,
      )
      return toJobDto(await requireJob(userId, id))
    },

    async remove(userId: string, id: string): Promise<void> {
      await requireJob(userId, id)
      await repo.delete(userId, id)
    },

    async setBookmark(userId: string, id: string, on: boolean): Promise<JobDto> {
      await requireJob(userId, id)
      await repo.setBookmark(userId, id, on)
      return toJobDto(await requireJob(userId, id))
    },

    async importCsv(userId: string, text: string, dryRun: boolean): Promise<ImportSummary> {
      return importJobsCsv({ repo, userId, text, dryRun })
    },
  }
}

export type JobsService = ReturnType<typeof createJobsService>

