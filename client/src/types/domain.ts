// Shapes the UI works with. They mirror the API design in docs/API.md, so
// Stage 2 can swap the placeholder data for real responses without touching pages.

export type RemoteType = 'REMOTE' | 'HYBRID' | 'ONSITE' | 'UNKNOWN'
export type EmploymentType = 'INTERNSHIP' | 'PART_TIME' | 'FULL_TIME' | 'CONTRACT'
export type JobStatus = 'ACTIVE' | 'CLOSED' | 'UNKNOWN'
export type CompanyStage = 'IDEA' | 'PRE_SEED' | 'SEED' | 'SERIES_A_PLUS' | 'GROWTH' | 'PUBLIC' | 'OTHER'

export interface CompanySummary {
  id: string
  name: string
}

export interface Company extends CompanySummary {
  website: string | null
  industry: string
  description: string
  stage: CompanyStage
  location: string
  careersUrl: string | null
  linkedinUrl: string | null
  /** Computed by the API: number of ACTIVE jobs for this company. */
  openJobsCount: number
  contactsCount: number
  updatedAt: string
}

export interface Contact {
  id: string
  companyId: string
  fullName: string
  title: string
  linkedinUrl: string | null
  email: string | null
  isPrimary: boolean
  notes: string | null
}

export interface Note {
  id: string
  companyId: string
  contactId: string | null
  body: string
  createdAt: string
}

export interface Job {
  id: string
  company: CompanySummary
  title: string
  description: string
  location: string
  remoteType: RemoteType
  employmentType: EmploymentType
  roleType: string
  experienceMinYears: number
  experienceMaxYears: number
  stipendMin: number | null
  stipendMax: number | null
  currency: string
  skills: string[]
  applyUrl: string
  sourceUrl: string
  status: JobStatus
  firstSeenAt: string
  lastVerifiedAt: string | null
  bookmarked: boolean
}

// ---- Stage 1.4 shapes ----

export type PipelineStatus =
  | 'DISCOVERED'
  | 'SHORTLISTED'
  | 'CONTACT_IDENTIFIED'
  | 'EMAIL_DRAFTED'
  | 'CONTACTED'
  | 'REPLIED'
  | 'FOLLOW_UP_REQUIRED'
  | 'INTERVIEW_SCHEDULED'
  | 'REJECTED'
  | 'CLOSED'

export interface PipelineEntry {
  id: string
  company: CompanySummary
  jobTitle: string | null
  status: PipelineStatus
  lastContactedAt: string | null
  /** Calendar date, YYYY-MM-DD. */
  nextFollowUpAt: string | null
  interviewAt: string | null
  updatedAt: string
}

export type OutreachChannel = 'EMAIL' | 'LINKEDIN_DM'
export type OutreachStyle = 'CONCISE' | 'FORMAL' | 'ENTHUSIASTIC' | 'TECHNICAL'
export type DraftStatus = 'DRAFT' | 'SENDING' | 'SENT' | 'SEND_FAILED' | 'DISCARDED'

export interface OutreachDraft {
  id: string
  company: CompanySummary
  contactName: string | null
  channel: OutreachChannel
  style: OutreachStyle
  subject: string
  body: string
  status: DraftStatus
  updatedAt: string
}

export interface OutreachMessage {
  id: string
  company: CompanySummary
  direction: 'OUTBOUND' | 'INBOUND'
  channel: OutreachChannel
  subject: string
  occurredAt: string
}

export interface ActivityEntry {
  id: string
  summary: string
  createdAt: string
}

export interface ResumeProject {
  name: string
  description: string
  technologies: string[]
  url: string
}

export type ResumeParseStatus = 'PENDING' | 'PARSED' | 'FAILED' | 'SKIPPED'

export interface Resume {
  id: string
  label: string
  fileName: string
  isPrimary: boolean
  parseStatus: ResumeParseStatus
  parseError: string | null
  skills: string[]
  projects: ResumeProject[]
  updatedAt: string
}

export interface Profile {
  headline: string
  location: string
  preferredRoleTypes: string[]
  remotePreference: RemoteType
  minStipendMonthly: number | null
}
