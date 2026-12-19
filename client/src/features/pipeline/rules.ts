import type { PipelineEntry, PipelineStatus } from '../../types/domain'

/** Statuses that mean "no further follow-up needed". */
export const CLOSED_STATUSES: readonly PipelineStatus[] = ['REJECTED', 'CLOSED']

/** A follow-up is due when its date is today or earlier and the company is still open. */
export function isFollowUpDue(entry: PipelineEntry, today: string): boolean {
  return entry.nextFollowUpAt !== null && entry.nextFollowUpAt <= today && !CLOSED_STATUSES.includes(entry.status)
}
