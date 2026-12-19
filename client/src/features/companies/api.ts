import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiRequest } from '../../lib/api'
import { MOCK_JOBS } from '../../mock/jobs'
import { delay } from '../../mock/delay'
import type { Company, CompanyStage, Contact, Job, Note } from '../../types/domain'

// Companies, contacts and notes (docs/API.md §9) are real. Open roles still come from
// placeholder data until Session 2.5 (jobs), at which point fetchCompanyJobs changes too.

export const companyKeys = {
  all: ['companies'] as const,
  list: (search: string) => ['companies', 'list', search] as const,
  detail: (id: string) => ['companies', 'detail', id] as const,
  contacts: (id: string) => ['companies', id, 'contacts'] as const,
  notes: (id: string) => ['companies', id, 'notes'] as const,
  jobs: (id: string) => ['companies', id, 'jobs'] as const,
}

export interface CompanyInput {
  name: string
  website: string
  industry: string
  description: string
  stage: CompanyStage
  location: string
  careersUrl: string
  linkedinUrl: string
}

export interface ContactInput {
  fullName: string
  title: string
  linkedinUrl: string
  email: string
  isPrimary: boolean
  notes: string
}

/** Empty form text becomes null for optional web links and emails (the server rejects "" for those). */
const orNull = (value: string) => (value.trim() === '' ? null : value.trim())

export function fetchCompanies(search: string): Promise<Company[]> {
  const params = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''
  return apiRequest<Company[]>(`/api/v1/companies${params}`)
}

export function fetchCompany(id: string): Promise<Company | null> {
  return apiRequest<Company>(`/api/v1/companies/${id}`).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  })
}

export function fetchContacts(companyId: string): Promise<Contact[]> {
  return apiRequest<Contact[]>(`/api/v1/companies/${companyId}/contacts`)
}

export function fetchNotes(companyId: string): Promise<Note[]> {
  return apiRequest<Note[]>(`/api/v1/companies/${companyId}/notes`)
}

export async function fetchCompanyJobs(companyId: string): Promise<Job[]> {
  // Placeholder until Session 2.5 (jobs).
  await delay(200)
  return MOCK_JOBS.filter((job) => job.company.id === companyId && job.status !== 'CLOSED')
}

export function createCompany(input: CompanyInput): Promise<Company> {
  return apiRequest<Company>('/api/v1/companies', {
    method: 'POST',
    body: JSON.stringify({
      ...input,
      website: orNull(input.website),
      careersUrl: orNull(input.careersUrl),
      linkedinUrl: orNull(input.linkedinUrl),
    }),
  })
}

export function addContact(companyId: string, input: ContactInput): Promise<Contact> {
  return apiRequest<Contact>(`/api/v1/companies/${companyId}/contacts`, {
    method: 'POST',
    body: JSON.stringify({ ...input, linkedinUrl: orNull(input.linkedinUrl), email: orNull(input.email) }),
  })
}

export function setPrimaryContact(contactId: string): Promise<Contact> {
  return apiRequest<Contact>(`/api/v1/contacts/${contactId}`, { method: 'PATCH', body: JSON.stringify({ isPrimary: true }) })
}

export function addNote(companyId: string, body: string, contactId: string | null): Promise<Note> {
  return apiRequest<Note>(`/api/v1/companies/${companyId}/notes`, {
    method: 'POST',
    body: JSON.stringify({ body, contactId }),
  })
}

export function deleteNote(noteId: string): Promise<void> {
  return apiRequest<{ deleted: true }>(`/api/v1/notes/${noteId}`, { method: 'DELETE' }).then(() => undefined)
}

export function useCompanies(search: string) {
  return useQuery({ queryKey: companyKeys.list(search), queryFn: () => fetchCompanies(search) })
}

export function useCompany(id: string) {
  return useQuery({ queryKey: companyKeys.detail(id), queryFn: () => fetchCompany(id) })
}

export function useCompanyContacts(id: string) {
  return useQuery({ queryKey: companyKeys.contacts(id), queryFn: () => fetchContacts(id) })
}

export function useCompanyNotes(id: string) {
  return useQuery({ queryKey: companyKeys.notes(id), queryFn: () => fetchNotes(id) })
}

export function useCompanyJobs(id: string) {
  return useQuery({ queryKey: companyKeys.jobs(id), queryFn: () => fetchCompanyJobs(id) })
}

/** Refreshes the company lists and details, and the contacts and notes of one company. */
function useInvalidateCompany(companyId?: string) {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: companyKeys.all })
    if (companyId) {
      void queryClient.invalidateQueries({ queryKey: companyKeys.contacts(companyId) })
      void queryClient.invalidateQueries({ queryKey: companyKeys.notes(companyId) })
    }
  }
}

export function useCreateCompany() {
  const invalidate = useInvalidateCompany()
  return useMutation({ mutationFn: createCompany, onSettled: invalidate })
}

export function useAddContact(companyId: string) {
  const invalidate = useInvalidateCompany(companyId)
  return useMutation({ mutationFn: (input: ContactInput) => addContact(companyId, input), onSettled: invalidate })
}

export function useSetPrimaryContact(companyId: string) {
  const invalidate = useInvalidateCompany(companyId)
  return useMutation({ mutationFn: setPrimaryContact, onSettled: invalidate })
}

export function useAddNote(companyId: string) {
  const invalidate = useInvalidateCompany(companyId)
  return useMutation({
    mutationFn: (input: { body: string; contactId: string | null }) => addNote(companyId, input.body, input.contactId),
    onSettled: invalidate,
  })
}

export function useDeleteNote(companyId: string) {
  const invalidate = useInvalidateCompany(companyId)
  return useMutation({ mutationFn: deleteNote, onSettled: invalidate })
}
