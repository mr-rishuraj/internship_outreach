import { useQuery } from '@tanstack/react-query'
import { MOCK_COMPANIES, MOCK_CONTACTS, MOCK_NOTES } from '../../mock/companies'
import { MOCK_JOBS } from '../../mock/jobs'
import { delay } from '../../mock/delay'
import type { Company, Contact, Job, Note } from '../../types/domain'

// PLACEHOLDER API. Same shapes as docs/API.md §9. Stage 2 swaps in real requests.

export const companyKeys = {
  all: ['companies'] as const,
  list: (search: string) => ['companies', 'list', search] as const,
  detail: (id: string) => ['companies', 'detail', id] as const,
  contacts: (id: string) => ['companies', id, 'contacts'] as const,
  notes: (id: string) => ['companies', id, 'notes'] as const,
  jobs: (id: string) => ['companies', id, 'jobs'] as const,
}

function withCounts(company: (typeof MOCK_COMPANIES)[number]): Company {
  return {
    ...company,
    openJobsCount: MOCK_JOBS.filter((job) => job.company.id === company.id && job.status === 'ACTIVE').length,
    contactsCount: MOCK_CONTACTS.filter((contact) => contact.companyId === company.id).length,
  }
}

export async function fetchCompanies(search: string): Promise<Company[]> {
  await delay()
  const term = search.trim().toLowerCase()
  return MOCK_COMPANIES.filter(
    (company) =>
      !term ||
      company.name.toLowerCase().includes(term) ||
      company.industry.toLowerCase().includes(term) ||
      company.location.toLowerCase().includes(term),
  )
    .map(withCounts)
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function fetchCompany(id: string): Promise<Company | null> {
  await delay()
  const company = MOCK_COMPANIES.find((item) => item.id === id)
  return company ? withCounts(company) : null
}

export async function fetchContacts(companyId: string): Promise<Contact[]> {
  await delay(200)
  return MOCK_CONTACTS.filter((contact) => contact.companyId === companyId).sort(
    (a, b) => Number(b.isPrimary) - Number(a.isPrimary),
  )
}

export async function fetchNotes(companyId: string): Promise<Note[]> {
  await delay(200)
  return MOCK_NOTES.filter((note) => note.companyId === companyId).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )
}

export async function fetchCompanyJobs(companyId: string): Promise<Job[]> {
  await delay(200)
  return MOCK_JOBS.filter((job) => job.company.id === companyId && job.status !== 'CLOSED')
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
