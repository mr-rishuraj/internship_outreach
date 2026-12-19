import { describe, expect, it } from 'vitest'
import type { OutreachMessage, PipelineEntry } from '../../types/domain'
import { buildDashboard } from './api'

const entry = (overrides: Partial<PipelineEntry>): PipelineEntry => ({
  id: 'e',
  company: { id: 'c', name: 'Company' },
  jobTitle: null,
  status: 'CONTACTED',
  lastContactedAt: null,
  nextFollowUpAt: null,
  interviewAt: null,
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
})

const message = (overrides: Partial<OutreachMessage>): OutreachMessage => ({
  id: 'm',
  company: { id: 'c', name: 'Company' },
  direction: 'OUTBOUND',
  channel: 'EMAIL',
  subject: 's',
  occurredAt: '2026-12-01T10:00:00.000Z',
  ...overrides,
})

const TODAY = '2026-12-19' // a Saturday; its week starts Monday 2026-12-14

describe('buildDashboard', () => {
  it('counts follow-ups that are due today or overdue, but not closed companies', () => {
    const pipeline = [
      entry({ id: '1', nextFollowUpAt: '2026-12-17' }),
      entry({ id: '2', nextFollowUpAt: '2026-12-19' }),
      entry({ id: '3', nextFollowUpAt: '2026-12-25' }),
      entry({ id: '4', nextFollowUpAt: '2026-12-10', status: 'REJECTED' }),
    ]
    const data = buildDashboard(pipeline, [], [], TODAY)
    expect(data.stats.followUpsDue).toBe(2)
    expect(data.dueEntries.map((e) => e.id)).toEqual(['1', '2'])
  })

  it('splits sent emails into total and this week, and counts replies', () => {
    const messages = [
      message({ id: 'a', occurredAt: '2026-12-02T10:00:00.000Z' }),
      message({ id: 'b', occurredAt: '2026-12-16T10:00:00.000Z' }),
      message({ id: 'c', direction: 'INBOUND', occurredAt: '2026-12-17T10:00:00.000Z' }),
    ]
    const data = buildDashboard([], messages, [], TODAY)
    expect(data.stats.emailsSentTotal).toBe(2)
    expect(data.stats.emailsSentThisWeek).toBe(1)
    expect(data.stats.repliesTotal).toBe(1)
  })

  it('returns eight weekly buckets, oldest first, ending with the current week', () => {
    const data = buildDashboard([], [], [], TODAY)
    expect(data.sentByWeek).toHaveLength(8)
    expect(data.sentByWeek[7].weekStart).toBe('2026-12-14')
    expect(data.sentByWeek[0].weekStart).toBe('2026-10-26')
  })

  it('lists only scheduled interviews, sorted by date', () => {
    const pipeline = [
      entry({ id: 'late', status: 'INTERVIEW_SCHEDULED', interviewAt: '2026-12-30T10:00:00.000Z' }),
      entry({ id: 'soon', status: 'INTERVIEW_SCHEDULED', interviewAt: '2026-12-22T10:00:00.000Z' }),
      entry({ id: 'other', status: 'REPLIED', interviewAt: '2026-12-21T10:00:00.000Z' }),
    ]
    const data = buildDashboard(pipeline, [], [], TODAY)
    expect(data.upcomingInterviews.map((e) => e.id)).toEqual(['soon', 'late'])
    expect(data.stats.interviewsUpcoming).toBe(2)
  })
})
