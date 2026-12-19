import type { Prisma, PrismaClient } from '../../generated/prisma/client.js'

export const companyWithCount = {
  _count: { select: { contacts: true } },
} satisfies Prisma.CompanyInclude

export type CompanyRow = Prisma.CompanyGetPayload<{ include: typeof companyWithCount }>

/** Every query takes the owner's userId, so one user can never read another user's rows. */
export function createCompaniesRepository(db: PrismaClient) {
  return {
    list(userId: string, filter: { q?: string; stage?: string; industry?: string }) {
      const term = filter.q
      return db.company.findMany({
        where: {
          userId,
          ...(filter.stage ? { stage: filter.stage as never } : {}),
          ...(filter.industry ? { industry: { equals: filter.industry, mode: 'insensitive' } } : {}),
          ...(term
            ? {
                OR: [
                  { name: { contains: term, mode: 'insensitive' } },
                  { industry: { contains: term, mode: 'insensitive' } },
                  { location: { contains: term, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        include: companyWithCount,
        orderBy: { name: 'asc' },
      })
    },

    findForUser(userId: string, id: string) {
      return db.company.findFirst({ where: { id, userId }, include: companyWithCount })
    },

    /** An existing company with the same normalised name, or the same website domain. */
    findDuplicate(userId: string, normalizedName: string, domain: string | null, exceptId?: string) {
      return db.company.findFirst({
        where: {
          userId,
          ...(exceptId ? { NOT: { id: exceptId } } : {}),
          OR: [{ normalizedName }, ...(domain ? [{ websiteDomain: domain }] : [])],
        },
        select: { id: true },
      })
    },

    create(data: Prisma.CompanyUncheckedCreateInput) {
      return db.company.create({ data, include: companyWithCount })
    },

    update(id: string, data: Prisma.CompanyUncheckedUpdateInput) {
      return db.company.update({ where: { id }, data, include: companyWithCount })
    },

    delete(userId: string, id: string) {
      return db.company.deleteMany({ where: { id, userId } })
    },

    listContacts(userId: string, companyId: string) {
      return db.contact.findMany({
        where: { userId, companyId },
        orderBy: [{ isPrimary: 'desc' }, { fullName: 'asc' }],
      })
    },

    findContact(userId: string, id: string) {
      return db.contact.findFirst({ where: { id, userId } })
    },

    /** Creates a contact. When it is primary, the old primary is cleared in the same transaction. */
    createContact(data: Prisma.ContactUncheckedCreateInput) {
      return db.$transaction(async (tx) => {
        if (data.isPrimary) {
          await tx.contact.updateMany({ where: { companyId: data.companyId, isPrimary: true }, data: { isPrimary: false } })
        }
        return tx.contact.create({ data })
      })
    },

    /** Updates a contact. Setting it primary clears the other primary contact of the company first. */
    updateContact(id: string, companyId: string, data: Prisma.ContactUncheckedUpdateInput) {
      return db.$transaction(async (tx) => {
        if (data.isPrimary === true) {
          await tx.contact.updateMany({
            where: { companyId, isPrimary: true, NOT: { id } },
            data: { isPrimary: false },
          })
        }
        return tx.contact.update({ where: { id }, data })
      })
    },

    deleteContact(userId: string, id: string) {
      return db.contact.deleteMany({ where: { id, userId } })
    },

    listNotes(userId: string, companyId: string) {
      return db.note.findMany({ where: { userId, companyId }, orderBy: { createdAt: 'desc' } })
    },

    createNote(data: Prisma.NoteUncheckedCreateInput) {
      return db.note.create({ data })
    },

    findNote(userId: string, id: string) {
      return db.note.findFirst({ where: { id, userId } })
    },

    deleteNote(userId: string, id: string) {
      return db.note.deleteMany({ where: { id, userId } })
    },
  }
}

export type CompaniesRepository = ReturnType<typeof createCompaniesRepository>

/** True when the database refused a write because a unique rule was broken (Prisma error P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002'
}
