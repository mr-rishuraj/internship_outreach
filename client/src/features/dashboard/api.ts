import { useQuery } from '@tanstack/react-query'
import { MOCK_ACTIVITY, MOCK_MESSAGES, MOCK_PIPELINE } from '../../mock/pipeline'
import { delay } from '../../mock/delay'
import type { ActivityEntry, OutreachMessage, PipelineEntry, PipelineStatus } from '../../types/domain'
import { addDays, dayOf, todayIso, weekStartIso } from '../../utils/dates'
import { PIPELINE_STATUSES } from '../pipeline/statusBadge'
import { CLOSED_STATUSES, isFollowUpDue } from '../pipeline/rules'

// PLACEHOLDER API (docs/API.md §12). In Stage 4.3 this becomes aggregate queries on
// the server. Here the same numbers are computed in the browser.

export interface DashboardData {
  stats: {
    activeCompanies: number
    emailsSentTotal: number
    emailsSentThisWeek: number
    repliesTotal: number
    followUpsDue: number
    interviewsUpcoming: number
  }
  funnel: Array<{ status: PipelineStatus; count: number }>
  sentByWeek: Array<{ weekStart: string; count: number }>
  dueEntries: PipelineEntry[]
  upcomingInterviews: PipelineEntry[]
  activity: ActivityEntry[]
}

export function buildDashboard(
  pipeline: PipelineEntry[],
  messages: OutreachMessage[],
  activity: ActivityEntry[],
  today: string,
): DashboardData {
  const thisWeek = weekStartIso(today)
  const outbound = messages.filter((message) => message.direction === 'OUTBOUND')

  // Eight weeks ending with the current one, oldest first.
  const weekStarts = Array.from({ length: 8 }, (_, index) => addDays(thisWeek, -7 * (7 - index)))
  const sentByWeek = weekStarts.map((weekStart) => ({
    weekStart,
    count: outbound.filter((message) => weekStartIso(dayOf(message.occurredAt)) === weekStart).length,
  }))

  const dueEntries = pipeline
    .filter((entry) => isFollowUpDue(entry, today))
    .sort((a, b) => (a.nextFollowUpAt ?? '').localeCompare(b.nextFollowUpAt ?? ''))

  const upcomingInterviews = pipeline
    .filter((entry) => entry.status === 'INTERVIEW_SCHEDULED' && entry.interviewAt !== null)
    .sort((a, b) => (a.interviewAt ?? '').localeCompare(b.interviewAt ?? ''))

  return {
    stats: {
      activeCompanies: pipeline.filter((entry) => !CLOSED_STATUSES.includes(entry.status) && entry.status !== 'DISCOVERED').length,
      emailsSentTotal: outbound.length,
      emailsSentThisWeek: outbound.filter((message) => dayOf(message.occurredAt) >= thisWeek).length,
      repliesTotal: messages.filter((message) => message.direction === 'INBOUND').length,
      followUpsDue: dueEntries.length,
      interviewsUpcoming: upcomingInterviews.length,
    },
    funnel: PIPELINE_STATUSES.map((status) => ({
      status,
      count: pipeline.filter((entry) => entry.status === status).length,
    })),
    sentByWeek,
    dueEntries,
    upcomingInterviews,
    activity: [...activity].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 20),
  }
}

export async function fetchDashboard(): Promise<DashboardData> {
  await delay()
  return buildDashboard(
    MOCK_PIPELINE.map((entry) => ({ ...entry })),
    MOCK_MESSAGES.map((message) => ({ ...message })),
    MOCK_ACTIVITY,
    todayIso(),
  )
}

export function useDashboard() {
  return useQuery({ queryKey: ['dashboard'], queryFn: fetchDashboard })
}
