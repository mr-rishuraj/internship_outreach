import type { RemoteType } from '../../types/domain'

/**
 * Filters for the Jobs list. They live in the URL (query string), so a filtered
 * view can be bookmarked, shared, and survives reload and the back button.
 */
export interface JobFilters {
  q: string
  location: string
  remoteType: RemoteType | 'ANY'
  roleType: string | 'ANY'
  stipendMin: number | null
  skill: string
  page: number
}

export const REMOTE_OPTIONS: Array<{ value: RemoteType | 'ANY'; label: string }> = [
  { value: 'ANY', label: 'Any location type' },
  { value: 'REMOTE', label: 'Remote' },
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'ONSITE', label: 'On-site' },
]

export const ROLE_TYPE_OPTIONS = [
  'backend',
  'frontend',
  'fullstack',
  'data',
  'ml',
  'devops',
  'security',
  'mobile',
  'embedded',
  'testing',
  'other',
] as const

export const DEFAULT_JOB_FILTERS: JobFilters = {
  q: '',
  location: '',
  remoteType: 'ANY',
  roleType: 'ANY',
  stipendMin: null,
  skill: '',
  page: 1,
}

const REMOTE_VALUES: ReadonlyArray<JobFilters['remoteType']> = ['ANY', 'REMOTE', 'HYBRID', 'ONSITE']

/** Read filters from a query string. Unknown or malformed values fall back to the defaults. */
export function parseJobFilters(params: URLSearchParams): JobFilters {
  const remoteRaw = params.get('remote') ?? 'ANY'
  const remoteType = REMOTE_VALUES.includes(remoteRaw as JobFilters['remoteType'])
    ? (remoteRaw as JobFilters['remoteType'])
    : 'ANY'

  const roleRaw = params.get('role') ?? 'ANY'
  const roleType = roleRaw === 'ANY' || (ROLE_TYPE_OPTIONS as readonly string[]).includes(roleRaw) ? roleRaw : 'ANY'

  const stipendRaw = params.get('stipend')
  const stipendParsed = stipendRaw === null ? NaN : Number(stipendRaw)
  const stipendMin = Number.isInteger(stipendParsed) && stipendParsed > 0 ? stipendParsed : null

  const pageParsed = Number(params.get('page') ?? '1')
  const page = Number.isInteger(pageParsed) && pageParsed >= 1 ? pageParsed : 1

  return {
    q: (params.get('q') ?? '').trim(),
    location: (params.get('location') ?? '').trim(),
    remoteType,
    roleType,
    stipendMin,
    skill: (params.get('skill') ?? '').trim(),
    page,
  }
}

/**
 * Write filters to a query string. Default values are left out, so the URL
 * stays short: an unfiltered list has no query string at all.
 */
export function toJobSearchParams(filters: JobFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.location) params.set('location', filters.location)
  if (filters.remoteType !== 'ANY') params.set('remote', filters.remoteType)
  if (filters.roleType !== 'ANY') params.set('role', filters.roleType)
  if (filters.stipendMin !== null) params.set('stipend', String(filters.stipendMin))
  if (filters.skill) params.set('skill', filters.skill)
  if (filters.page > 1) params.set('page', String(filters.page))
  return params
}

/** Number of filters that differ from the defaults (page is not a filter). */
export function countActiveFilters(filters: JobFilters): number {
  return [
    filters.q,
    filters.location,
    filters.remoteType !== 'ANY' ? 'x' : '',
    filters.roleType !== 'ANY' ? 'x' : '',
    filters.stipendMin !== null ? 'x' : '',
    filters.skill,
  ].filter(Boolean).length
}
