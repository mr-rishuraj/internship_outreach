import type { BadgeVariant } from '../../components/ui'
import type { DraftStatus, OutreachChannel, OutreachStyle } from '../../types/domain'

export const DRAFT_STATUS_LABELS: Record<DraftStatus, string> = {
  DRAFT: 'Draft',
  SENDING: 'Sending',
  SENT: 'Sent',
  SEND_FAILED: 'Send failed',
  DISCARDED: 'Discarded',
}

export const DRAFT_STATUS_VARIANTS: Record<DraftStatus, BadgeVariant> = {
  DRAFT: 'neutral',
  SENDING: 'info',
  SENT: 'success',
  SEND_FAILED: 'danger',
  DISCARDED: 'neutral',
}

export const CHANNEL_LABELS: Record<OutreachChannel, string> = {
  EMAIL: 'Email',
  LINKEDIN_DM: 'LinkedIn DM',
}

export const STYLE_OPTIONS: Array<{ value: OutreachStyle; label: string }> = [
  { value: 'CONCISE', label: 'Concise' },
  { value: 'FORMAL', label: 'Formal' },
  { value: 'ENTHUSIASTIC', label: 'Enthusiastic' },
  { value: 'TECHNICAL', label: 'Technical' },
]
