import { Link } from 'react-router'
import { Badge, Card, CardBody, CardHeader, CardTitle, EmptyState, Skeleton } from '../../components/ui'
import { useDashboard, type DashboardData } from '../../features/dashboard/api'
import { PIPELINE_STATUS_LABELS, statusBadgeVariant } from '../../features/pipeline/statusBadge'
import { formatCalendarDate, formatTimestamp } from '../../utils/dates'

export function DashboardPage() {
  const { data, isPending, isError, refetch } = useDashboard()

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-text-muted">Your internship search at a glance.</p>
      </header>

      {isError ? (
        <EmptyState title="Could not load the dashboard" action={<button type="button" className="text-sm underline" onClick={() => void refetch()}>Retry</button>} />
      ) : isPending ? (
        <div className="flex flex-col gap-4" aria-busy="true">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-64" />
        </div>
      ) : (
        <Overview data={data} />
      )}
    </div>
  )
}

function Overview({ data }: { data: DashboardData }) {
  const { stats } = data
  const cards: Array<{ label: string; value: number; hint: string }> = [
    { label: 'Active companies', value: stats.activeCompanies, hint: 'In progress, not closed' },
    { label: 'Emails sent', value: stats.emailsSentTotal, hint: `${stats.emailsSentThisWeek} this week` },
    { label: 'Replies', value: stats.repliesTotal, hint: 'Received in total' },
    { label: 'Follow-ups due', value: stats.followUpsDue, hint: 'Due today or overdue' },
    { label: 'Interviews', value: stats.interviewsUpcoming, hint: 'Scheduled' },
  ]

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => (
          <Card key={card.label}>
            <CardBody className="flex flex-col gap-1">
              <span className="text-xs uppercase tracking-wide text-text-subtle">{card.label}</span>
              <span className="text-3xl font-semibold tabular-nums">{card.value}</span>
              <span className="text-xs text-text-muted">{card.hint}</span>
            </CardBody>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Emails sent, last 8 weeks</CardTitle>
            </CardHeader>
            <CardBody>
              <WeeklyBars data={data.sentByWeek} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pipeline funnel</CardTitle>
            </CardHeader>
            <CardBody>
              <ul className="flex flex-col gap-2.5">
                {data.funnel.map((step) => {
                  const max = Math.max(1, ...data.funnel.map((item) => item.count))
                  return (
                    <li key={step.status} className="grid grid-cols-[150px_1fr_28px] items-center gap-3 text-sm">
                      <span className="truncate text-text-muted">{PIPELINE_STATUS_LABELS[step.status]}</span>
                      <span className="h-2 overflow-hidden rounded-full bg-surface-raised">
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${(step.count / max) * 100}%` }} />
                      </span>
                      <span className="text-right tabular-nums">{step.count}</span>
                    </li>
                  )
                })}
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
            </CardHeader>
            <CardBody>
              {data.activity.length === 0 ? (
                <p className="text-sm text-text-muted">Nothing yet. Activity shows up as you work.</p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {data.activity.map((item) => (
                    <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                      <span>{item.summary}</span>
                      <time className="text-xs text-text-subtle" dateTime={item.createdAt}>
                        {formatTimestamp(item.createdAt)}
                      </time>
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Follow-ups due</CardTitle>
            </CardHeader>
            <CardBody>
              {data.dueEntries.length === 0 ? (
                <p className="text-sm text-text-muted">You are all caught up.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {data.dueEntries.map((entry) => (
                    <li key={entry.id} className="flex items-center justify-between gap-2 text-sm">
                      <Link to={`/companies/${entry.company.id}`} className="font-medium hover:underline">
                        {entry.company.name}
                      </Link>
                      <Badge variant="warning">{formatCalendarDate(entry.nextFollowUpAt ?? '')}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming interviews</CardTitle>
            </CardHeader>
            <CardBody>
              {data.upcomingInterviews.length === 0 ? (
                <p className="text-sm text-text-muted">No interviews scheduled.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {data.upcomingInterviews.map((entry) => (
                    <li key={entry.id} className="flex flex-col gap-0.5 text-sm">
                      <Link to={`/companies/${entry.company.id}`} className="font-medium hover:underline">
                        {entry.company.name}
                      </Link>
                      <span className="text-text-muted">{entry.interviewAt ? formatTimestamp(entry.interviewAt) : ''}</span>
                      <Badge variant={statusBadgeVariant(entry.status)} className="w-fit">
                        {PIPELINE_STATUS_LABELS[entry.status]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </aside>
      </div>
    </>
  )
}

function WeeklyBars({ data }: { data: DashboardData['sentByWeek'] }) {
  const max = Math.max(1, ...data.map((week) => week.count))
  return (
    <div className="flex h-40 items-end gap-3" role="img" aria-label={`Emails sent per week: ${data.map((w) => w.count).join(', ')}`}>
      {data.map((week) => (
        <div key={week.weekStart} className="flex h-full flex-1 flex-col justify-end gap-1.5">
          <span className="text-center text-xs tabular-nums text-text-muted">{week.count}</span>
          <span
            className="block w-full rounded-t-control bg-accent"
            style={{ height: week.count === 0 ? '2px' : `${(week.count / max) * 100}%`, opacity: week.count === 0 ? 0.25 : 1 }}
          />
          <span className="text-center text-[11px] text-text-subtle">{formatCalendarDate(week.weekStart)}</span>
        </div>
      ))}
    </div>
  )
}
