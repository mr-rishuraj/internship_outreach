import type { Prisma, PrismaClient } from '../../generated/prisma/client.js'

/** Includes what the job DTO needs. `bookmarks` is limited to this user, so no one else's state leaks. */
export const jobInclude = (userId: string) =>
  ({
    company: { select: { id: true, name: true } },
    skills: { include: { skill: true }, orderBy: { skill: { name: 'asc' } } },
    bookmarks: { where: { userId }, select: { userId: true } },
  }) satisfies Prisma.JobPostingInclude

export type JobRow = Prisma.JobPostingGetPayload<{ include: ReturnType<typeof jobInclude> }>

export function createJobsRepository(db: PrismaClient) {
  /** Find or create skills by name (case-insensitive key). Used inside transactions. */
  async function skillIds(tx: Prisma.TransactionClient, names: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>()
    for (const name of new Set(names.map((n) => n.trim()).filter(Boolean))) {
      const key = name.toLowerCase()
      const skill = await tx.skill.upsert({ where: { key }, create: { key, name }, update: {} })
      map.set(key, skill.id)
    }
    return map
  }

  async function replaceSkills(tx: Prisma.TransactionClient, jobId: string, names: string[]) {
    await tx.jobSkill.deleteMany({ where: { jobPostingId: jobId } })
    const ids = await skillIds(tx, names)
    if (ids.size > 0) {
      await tx.jobSkill.createMany({
        data: [...ids.values()].map((skillId) => ({ jobPostingId: jobId, skillId, weight: 2 })),
      })
    }
  }

  return {
    skillIds,

    async list(userId: string, where: Prisma.JobPostingWhereInput, page: number, pageSize: number) {
      const [items, total] = await db.$transaction([
        db.jobPosting.findMany({
          where: { userId, ...where },
          include: jobInclude(userId),
          orderBy: [{ firstSeenAt: 'desc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        db.jobPosting.count({ where: { userId, ...where } }),
      ])
      return { items, total }
    },

    /** All ACTIVE jobs of a user, for recommendations. */
    listActive(userId: string) {
      return db.jobPosting.findMany({
        where: { userId, status: 'ACTIVE' },
        include: jobInclude(userId),
      })
    },

    findForUser(userId: string, id: string) {
      return db.jobPosting.findFirst({ where: { id, userId }, include: jobInclude(userId) })
    },

    findByDedupeKeys(userId: string, keys: string[]) {
      return db.jobPosting.findMany({ where: { userId, dedupeKey: { in: keys } }, select: { id: true, dedupeKey: true } })
    },

    findDuplicate(userId: string, dedupeKey: string, exceptId?: string) {
      return db.jobPosting.findFirst({
        where: { userId, dedupeKey, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
        select: { id: true },
      })
    },

    /** Creates a job and its skills in one transaction. */
    create(userId: string, data: Omit<Prisma.JobPostingUncheckedCreateInput, 'userId'>, skills: string[]) {
      return db.$transaction(async (tx) => {
        const job = await tx.jobPosting.create({ data: { ...data, userId } })
        await replaceSkills(tx, job.id, skills)
        return job.id
      })
    },

    /** Updates a job; when `skills` is given, the list is replaced. */
    update(id: string, data: Prisma.JobPostingUncheckedUpdateInput, skills?: string[]) {
      return db.$transaction(async (tx) => {
        await tx.jobPosting.update({ where: { id }, data })
        if (skills) await replaceSkills(tx, id, skills)
        return id
      })
    },

    delete(userId: string, id: string) {
      return db.jobPosting.deleteMany({ where: { id, userId } })
    },

    async setBookmark(userId: string, jobPostingId: string, on: boolean) {
      if (on) {
        await db.bookmark.upsert({
          where: { userId_jobPostingId: { userId, jobPostingId } },
          create: { userId, jobPostingId },
          update: {},
        })
      } else {
        await db.bookmark.deleteMany({ where: { userId, jobPostingId } })
      }
    },

    /**
     * Finds a company of this user by normalised name (or websiteDomain), or creates it.
     * Optional metadata is stored on creation and only fills blank fields on existing rows.
     */
    async ensureCompany(
      userId: string,
      name: string,
      normalizedName: string,
      meta?: {
        websiteUrl?: string | null
        websiteDomain?: string | null
        industry?: string
        description?: string
        stage?: Prisma.CompanyUncheckedCreateInput['stage']
        location?: string
        careersUrl?: string | null
      },
    ): Promise<string> {
      const domain = meta?.websiteDomain ?? null
      const existing = await db.company.findFirst({
        where: {
          userId,
          OR: [{ normalizedName }, ...(domain ? [{ websiteDomain: domain }] : [])],
        },
        select: {
          id: true,
          websiteUrl: true,
          industry: true,
          description: true,
          stage: true,
          location: true,
          careersUrl: true,
        },
      })
      if (existing) {
        if (meta) {
          const patch: Prisma.CompanyUncheckedUpdateInput = {}
          if (!existing.websiteUrl && meta.websiteUrl) {
            patch.websiteUrl = meta.websiteUrl
            patch.websiteDomain = domain
          }
          if (!existing.industry && meta.industry) patch.industry = meta.industry.slice(0, 80)
          if (!existing.description && meta.description) patch.description = meta.description.slice(0, 2000)
          if (existing.stage === 'OTHER' && meta.stage && meta.stage !== 'OTHER') patch.stage = meta.stage
          if (!existing.location && meta.location) patch.location = meta.location.slice(0, 120)
          if (!existing.careersUrl && meta.careersUrl) patch.careersUrl = meta.careersUrl.slice(0, 300)
          if (Object.keys(patch).length > 0) {
            await db.company.update({ where: { id: existing.id }, data: patch })
          }
        }
        return existing.id
      }
      try {
        const created = await db.company.create({
          data: {
            userId,
            name: name.slice(0, 120),
            normalizedName,
            websiteUrl: meta?.websiteUrl?.slice(0, 300) ?? null,
            websiteDomain: domain,
            industry: (meta?.industry ?? '').slice(0, 80),
            description: (meta?.description ?? '').slice(0, 2000),
            stage: meta?.stage ?? 'OTHER',
            location: (meta?.location ?? '').slice(0, 120),
            careersUrl: meta?.careersUrl?.slice(0, 300) ?? null,
          },
          select: { id: true },
        })
        return created.id
      } catch (error) {
        // Another request created it a moment ago: use that one.
        const again = await db.company.findFirst({
          where: { userId, OR: [{ normalizedName }, ...(domain ? [{ websiteDomain: domain }] : [])] },
          select: { id: true },
        })
        if (again) return again.id
        throw error
      }
    },

    async ensureSource(
      name: string,
      kind: 'MANUAL' | 'CSV' | 'API_ADAPTER' | 'CAREERS_PAGE',
      meta?: { baseUrl?: string | null; termsNote?: string },
    ): Promise<string> {
      const source = await db.jobSource.upsert({
        where: { name },
        create: {
          name,
          kind,
          baseUrl: meta?.baseUrl ?? null,
          termsNote: meta?.termsNote ?? '',
        },
        update: {
          ...(meta?.baseUrl !== undefined ? { baseUrl: meta.baseUrl } : {}),
          ...(meta?.termsNote ? { termsNote: meta.termsNote } : {}),
        },
        select: { id: true },
      })
      return source.id
    },
  }
}

export type JobsRepository = ReturnType<typeof createJobsRepository>
