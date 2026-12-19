import type { CompanyStage, EmploymentType, RemoteType } from '../../generated/prisma/client.js'

export type AdapterId = 'yc-ats' | 'hn-hiring'

export interface StartupMeta {
  name: string
  websiteUrl?: string | null
  industry?: string
  description?: string
  stage?: CompanyStage
  location?: string
  careersUrl?: string | null
  /** YC batch label if known (e.g. "S24", "W25", "Spring 2025"). */
  batch?: string | null
  /** Year founded or YC batch year (e.g. 2023). */
  foundedYear?: number | null
  /** Approximate employee count if shown by source. */
  teamSize?: number | null
}

export interface RawJobCandidate {
  externalId: string
  startup: StartupMeta
  title: string
  description: string
  location: string
  applyUrl: string
  sourceUrl: string
  employmentType?: EmploymentType
  remoteType?: RemoteType
  roleType?: string
  experienceMinYears?: number | null
  experienceMaxYears?: number | null
  stipendMin?: number | null
  stipendMax?: number | null
  currency?: string
  skills?: string[]
}

export interface IngestionFilterConfig {
  /** Keep startups founded/backed within the last N years (default: 6; benchmark: 5–7). */
  maxAgeYears: number
  /** Skip tiny 1–2 person teams unlikely to hire interns (default: 5). */
  minTeamSize: number
  /** Skip huge late-stage/enterprise companies (default: 250). */
  maxTeamSize: number
  /** Allow startups whose headcount is not published if their batch/stage qualifies. */
  allowUnknownSize: boolean
  /** If true, keep only internships; if false, also allow 0–2 yr early-career / new-grad roles. */
  internshipsOnly: boolean
  /** When true, only internships and roles that say junior / new grad / entry level are kept. Default false: all non-senior software, data and ML roles are kept, with their level left unstated. */
  earlyCareerOnly: boolean
  /** Reference year for deterministic testing (defaults to current calendar year). */
  referenceYear: number
}

export const DEFAULT_FILTER_CONFIG: IngestionFilterConfig = {
  maxAgeYears: 6,
  minTeamSize: 5,
  maxTeamSize: 250,
  allowUnknownSize: true,
  internshipsOnly: false,
  earlyCareerOnly: false,
  referenceYear: new Date().getFullYear(),
}

export interface JobAdapter {
  readonly id: AdapterId
  readonly sourceName: string
  readonly kind: 'API_ADAPTER' | 'CAREERS_PAGE'
  readonly baseUrl: string
  readonly termsNote: string
  fetchCandidates(config: IngestionFilterConfig): Promise<RawJobCandidate[]>
}

export interface AdapterRunSummary {
  adapterId: AdapterId
  sourceName: string
  runId: string | null
  status: 'SUCCEEDED' | 'FAILED'
  fetched: number
  passedStartupFilter: number
  passedRoleFilter: number
  created: number
  updated: number
  skipped: number
  errorMessage: string | null
}
