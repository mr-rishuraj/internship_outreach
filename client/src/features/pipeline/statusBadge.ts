import type { BadgeVariant } from '../../components/ui'
import type { PipelineStatus } from '../../types/domain'

export type { PipelineStatus }

/** The ten pipeline statuses from the PRD (FR-P1), in board order. */
export const PIPELINE_STATUSES: readonly PipelineStatus[] = [
  'DISCOVERED',
  'SHORTLISTED',
  'CONTACT_IDENTIFIED',
  'EMAIL_DRAFTED',
  'CONTACTED',
  'REPLIED',
  'FOLLOW_UP_REQUIRED',
  'INTERVIEW_SCHEDULED',
  'REJECTED',
  'CLOSED',
]

export const PIPELINE_STATUS_LABELS: Record<PipelineStatus, string> = {
  DISCOVERED: 'Discovered',
  SHORTLISTED: 'Shortlisted',
  CONTACT_IDENTIFIED: 'Contact identified',
  EMAIL_DRAFTED: 'Email drafted',
  CONTACTED: 'Contacted',
  REPLIED: 'Replied',
  FOLLOW_UP_REQUIRED: 'Follow-up required',
  INTERVIEW_SCHEDULED: 'Interview scheduled',
  REJECTED: 'Rejected',
  CLOSED: 'Closed',
}

/**
 * TODO (your part, Session 1.1): decide which badge colour each status gets.
 * Guidance: green for progress you want, amber for waiting, red for rejected,
 * blue for active outreach, neutral for not-yet-started. Keep it to the
 * variants that Badge already supports.
 */
export function statusBadgeVariant(status: PipelineStatus): BadgeVariant {
  switch (status) {
    
    case 'DISCOVERED':
      return 'neutral'
    case 'CLOSED':
      return 'success'
    case 'CONTACTED':
      return 'accent'
    case 'CONTACT_IDENTIFIED':
      return 'info';
    case 'EMAIL_DRAFTED':
      return 'info';
    case 'FOLLOW_UP_REQUIRED':
      return 'warning';
    case 'INTERVIEW_SCHEDULED':
      return 'success';
    case 'REJECTED':
      return 'danger';
    case 'SHORTLISTED':
      return 'success';
    case 'REPLIED':
      return 'accent'

  }
}
