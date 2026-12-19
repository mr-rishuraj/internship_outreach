import type { Prisma, PrismaClient } from '../../generated/prisma/client.js'
import type { ProjectInput } from './resumes.schema.js'

export const resumeInclude = {
  skills: { include: { skill: true }, orderBy: { skill: { name: 'asc' } } },
  projects: { orderBy: { sortOrder: 'asc' } },
} satisfies Prisma.ResumeInclude

export type ResumeRow = Prisma.ResumeGetPayload<{ include: typeof resumeInclude }>

export function createResumesRepository(db: PrismaClient) {
  /** Writes skills and projects for a resume. Must be called inside a transaction (tx). */
  async function replaceContents(
    tx: Prisma.TransactionClient,
    resumeId: string,
    contents: { skills?: string[]; projects?: ProjectInput[]; source?: 'AI' | 'MANUAL' },
  ): Promise<void> {
    if (contents.skills) {
      await tx.resumeSkill.deleteMany({ where: { resumeId } })
      for (const name of new Set(contents.skills.map((s) => s.trim()))) {
        const key = name.toLowerCase()
        const skill = await tx.skill.upsert({
          where: { key },
          create: { key, name },
          update: {},
        })
        await tx.resumeSkill.create({
          data: { resumeId, skillId: skill.id, source: contents.source ?? 'MANUAL' },
        })
      }
    }
    if (contents.projects) {
      await tx.resumeProject.deleteMany({ where: { resumeId } })
      await tx.resumeProject.createMany({
        data: contents.projects.map((project, index) => ({ ...project, resumeId, sortOrder: index })),
      })
    }
  }

  return {
    list(userId: string) {
      return db.resume.findMany({
        where: { userId },
        include: resumeInclude,
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
      })
    },

    findForUser(userId: string, id: string) {
      return db.resume.findFirst({ where: { id, userId }, include: resumeInclude })
    },

    /** Only the storage key and file name. The key is never sent to the browser. */
    findFileInfo(userId: string, id: string) {
      return db.resume.findFirst({ where: { id, userId }, select: { storageKey: true, fileName: true } })
    },

    findRawText(userId: string, id: string) {
      return db.resume.findFirst({ where: { id, userId }, select: { rawText: true } }).then((row) => row?.rawText ?? null)
    },

    countForUser(userId: string) {
      return db.resume.count({ where: { userId } })
    },

    create(data: Prisma.ResumeUncheckedCreateInput) {
      return db.resume.create({ data })
    },

    /** Writes the label and/or contents in one transaction. */
    update(
      userId: string,
      id: string,
      changes: { label?: string; skills?: string[]; projects?: ProjectInput[] },
    ) {
      return db.$transaction(async (tx) => {
        const exists = await tx.resume.count({ where: { id, userId } })
        if (exists === 0) return false
        if (changes.label !== undefined) await tx.resume.update({ where: { id }, data: { label: changes.label } })
        await replaceContents(tx, id, { skills: changes.skills, projects: changes.projects })
        return true
      })
    },

    /** Saves extraction output and the parse status, in one transaction. */
    saveExtraction(id: string, extraction: { skills: string[]; projects: ProjectInput[] }) {
      return db.$transaction(async (tx) => {
        await replaceContents(tx, id, { ...extraction, source: 'AI' })
        await tx.resume.update({ where: { id }, data: { parseStatus: 'PARSED', parseError: null } })
      })
    },

    markParseStatus(id: string, status: 'FAILED' | 'SKIPPED', parseError: string | null) {
      return db.resume.update({ where: { id }, data: { parseStatus: status, parseError } })
    },

    delete(userId: string, id: string) {
      return db.resume.deleteMany({ where: { id, userId } })
    },

    /**
     * Makes one resume primary. Clears the old primary and sets the new one in a
     * transaction. The partial unique index means that if two requests race, the
     * database refuses the second one (the service turns that into a 409).
     */
    setPrimary(userId: string, id: string) {
      return db.$transaction(async (tx) => {
        const target = await tx.resume.count({ where: { id, userId } })
        if (target === 0) return false
        await tx.resume.updateMany({ where: { userId, isPrimary: true, NOT: { id } }, data: { isPrimary: false } })
        await tx.resume.update({ where: { id }, data: { isPrimary: true } })
        return true
      })
    },
  }
}

/** True when the database refused a write because a unique rule was broken (Prisma error P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002'
}

export type ResumesRepository = ReturnType<typeof createResumesRepository>
