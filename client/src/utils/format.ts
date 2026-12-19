import type { RemoteType, CompanyStage, EmploymentType } from '../types/domain'

const REMOTE_LABELS: Record<RemoteType, string> = {
  REMOTE: 'Remote',
  HYBRID: 'Hybrid',
  ONSITE: 'On-site',
  UNKNOWN: 'Location unclear',
}

const STAGE_LABELS: Record<CompanyStage, string> = {
  IDEA: 'Idea',
  PRE_SEED: 'Pre-seed',
  SEED: 'Seed',
  SERIES_A_PLUS: 'Series A+',
  GROWTH: 'Growth',
  PUBLIC: 'Public',
  OTHER: 'Other',
}

const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  INTERNSHIP: 'Internship',
  PART_TIME: 'Part-time',
  FULL_TIME: 'Full-time',
  CONTRACT: 'Contract',
}

export const remoteLabel = (value: RemoteType): string => REMOTE_LABELS[value]
export const stageLabel = (value: CompanyStage): string => STAGE_LABELS[value]
export const employmentLabel = (value: EmploymentType): string => EMPLOYMENT_LABELS[value]

/** "₹25,000–35,000 / month", or "Unpaid / not listed" when there is no figure. */
export function formatStipend(min: number | null, max: number | null, currency: string): string {
  if (min === null && max === null) return 'Not listed'
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 })
  if (min !== null && max !== null && min !== max) {
    return `${formatter.format(min)} – ${formatter.format(max)} / month`
  }
  return `${formatter.format(min ?? max ?? 0)} / month`
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function formatDate(iso: string | null): string {
  if (!iso) return 'Never'
  return DATE_FORMAT.format(new Date(iso))
}

export function formatExperience(min: number, max: number): string {
  if (min === 0 && max <= 1) return 'Open to students'
  return `${min}–${max} years`
}
