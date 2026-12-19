import { AppError, ConflictError, NotFoundError, ValidationError } from '../../utils/errors.js'
import { normalizeCompanyName, websiteDomainOf } from './normalize.js'
import { isUniqueViolation, type CompaniesRepository, type CompanyRow } from './companies.repository.js'
import type { CompanyInput, CompanyPatch, ContactInput, ContactPatch, NoteInput } from './companies.schema.js'

export interface CompanyDto {
  id: string
  name: string
  website: string | null
  industry: string
  description: string
  stage: string
  location: string
  careersUrl: string | null
  linkedinUrl: string | null
  /** Jobs are added in Stage 2.5. Until then there are none. */
  openJobsCount: number
  contactsCount: number
  updatedAt: string
}

export interface ContactDto {
  id: string
  companyId: string
  fullName: string
  title: string
  linkedinUrl: string | null
  email: string | null
  isPrimary: boolean
  notes: string
}

export interface NoteDto {
  id: string
  companyId: string
  contactId: string | null
  body: string
  createdAt: string
}

export function toCompanyDto(row: CompanyRow): CompanyDto {
  return {
    id: row.id,
    name: row.name,
    website: row.websiteUrl,
    industry: row.industry,
    description: row.description,
    stage: row.stage,
    location: row.location,
    careersUrl: row.careersUrl,
    linkedinUrl: row.linkedinUrl,
    openJobsCount: 0,
    contactsCount: row._count.contacts,
    updatedAt: row.updatedAt.toISOString(),
  }
}

/** Returned when a company already exists. The client gets the existing ID to link to. */
export class DuplicateCompanyError extends AppError {
  constructor(existingId: string) {
    super(409, 'DUPLICATE_COMPANY', 'A company with this name or website already exists.', [
      { path: 'existingId', message: existingId },
    ])
  }
}

export function createCompaniesService(repo: CompaniesRepository) {
  async function requireCompany(userId: string, id: string): Promise<CompanyRow> {
    const row = await repo.findForUser(userId, id)
    if (!row) throw new NotFoundError('Company not found.')
    return row
  }

  /** Fails with 409 when another company of this user has the same normalised name or domain. */
  async function assertNoDuplicate(userId: string, name: string, website: string | null, exceptId?: string) {
    const normalizedName = normalizeCompanyName(name)
    const duplicate = await repo.findDuplicate(userId, normalizedName, websiteDomainOf(website), exceptId)
    if (duplicate) throw new DuplicateCompanyError(duplicate.id)
    return normalizedName
  }

  async function requireContact(userId: string, id: string) {
    const contact = await repo.findContact(userId, id)
    if (!contact) throw new NotFoundError('Contact not found.')
    return contact
  }

  return {
    async list(userId: string, filter: { q?: string; stage?: string; industry?: string }) {
      return (await repo.list(userId, filter)).map(toCompanyDto)
    },

    async get(userId: string, id: string) {
      return toCompanyDto(await requireCompany(userId, id))
    },

    async create(userId: string, input: CompanyInput): Promise<CompanyDto> {
      const normalizedName = await assertNoDuplicate(userId, input.name, input.website)
      try {
        const row = await repo.create({
          userId,
          name: input.name,
          normalizedName,
          websiteUrl: input.website,
          websiteDomain: websiteDomainOf(input.website),
          industry: input.industry,
          description: input.description,
          stage: input.stage,
          location: input.location,
          careersUrl: input.careersUrl,
          linkedinUrl: input.linkedinUrl,
        })
        return toCompanyDto(row)
      } catch (error) {
        // Two requests creating the same company at once: the database unique rule catches the second.
        if (isUniqueViolation(error)) throw new DuplicateCompanyError('unknown')
        throw error
      }
    },

    async update(userId: string, id: string, patch: CompanyPatch): Promise<CompanyDto> {
      const current = await requireCompany(userId, id)
      const name = patch.name ?? current.name
      const website = patch.website !== undefined ? patch.website : current.websiteUrl
      // Re-check duplicates only when the identifying fields change.
      let normalizedName = current.normalizedName
      if (patch.name !== undefined || patch.website !== undefined) {
        normalizedName = await assertNoDuplicate(userId, name, website, id)
      }
      try {
        const row = await repo.update(id, {
          name,
          normalizedName,
          websiteUrl: website,
          websiteDomain: websiteDomainOf(website),
          industry: patch.industry,
          description: patch.description,
          stage: patch.stage,
          location: patch.location,
          careersUrl: patch.careersUrl,
          linkedinUrl: patch.linkedinUrl,
        })
        return toCompanyDto(row)
      } catch (error) {
        if (isUniqueViolation(error)) throw new DuplicateCompanyError('unknown')
        throw error
      }
    },

    async remove(userId: string, id: string): Promise<void> {
      await requireCompany(userId, id)
      // Contacts and notes are removed with it. Outbound messages (Stage 3) will block deletion.
      await repo.delete(userId, id)
    },

    async listContacts(userId: string, companyId: string): Promise<ContactDto[]> {
      await requireCompany(userId, companyId)
      return (await repo.listContacts(userId, companyId)).map(toContactDto)
    },

    async addContact(userId: string, companyId: string, input: ContactInput): Promise<ContactDto> {
      await requireCompany(userId, companyId)
      try {
        const row = await repo.createContact({ userId, companyId, ...input })
        return toContactDto(row)
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError('Another contact became primary at the same moment. Try again.')
        throw error
      }
    },

    async updateContact(userId: string, id: string, patch: ContactPatch): Promise<ContactDto> {
      const contact = await requireContact(userId, id)
      try {
        const row = await repo.updateContact(id, contact.companyId, patch)
        return toContactDto(row)
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError('Another contact became primary at the same moment. Try again.')
        throw error
      }
    },

    async removeContact(userId: string, id: string): Promise<void> {
      await requireContact(userId, id)
      await repo.deleteContact(userId, id)
    },

    async listNotes(userId: string, companyId: string): Promise<NoteDto[]> {
      await requireCompany(userId, companyId)
      return (await repo.listNotes(userId, companyId)).map(toNoteDto)
    },

    async addNote(userId: string, companyId: string, input: NoteInput): Promise<NoteDto> {
      await requireCompany(userId, companyId)
      if (input.contactId) {
        const contact = await requireContact(userId, input.contactId)
        if (contact.companyId !== companyId) {
          throw new ValidationError([{ path: 'body.contactId', message: 'That contact belongs to another company.' }])
        }
      }
      return toNoteDto(await repo.createNote({ userId, companyId, body: input.body, contactId: input.contactId }))
    },

    async removeNote(userId: string, id: string): Promise<void> {
      const note = await repo.findNote(userId, id)
      if (!note) throw new NotFoundError('Note not found.')
      await repo.deleteNote(userId, id)
    },
  }
}

export type CompaniesService = ReturnType<typeof createCompaniesService>

function toContactDto(row: {
  id: string
  companyId: string
  fullName: string
  title: string
  linkedinUrl: string | null
  email: string | null
  isPrimary: boolean
  notes: string
}): ContactDto {
  return {
    id: row.id,
    companyId: row.companyId,
    fullName: row.fullName,
    title: row.title,
    linkedinUrl: row.linkedinUrl,
    email: row.email,
    isPrimary: row.isPrimary,
    notes: row.notes,
  }
}

function toNoteDto(row: { id: string; companyId: string; contactId: string | null; body: string; createdAt: Date }): NoteDto {
  return {
    id: row.id,
    companyId: row.companyId,
    contactId: row.contactId,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  }
}
