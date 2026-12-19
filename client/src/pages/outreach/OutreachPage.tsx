import { useSearchParams } from 'react-router'
import { Badge, EmptyState, Skeleton } from '../../components/ui'
import { useDrafts, useMessages } from '../../features/outreach/api'
import { DraftEditor } from '../../features/outreach/DraftEditor'
import { CHANNEL_LABELS, DRAFT_STATUS_LABELS, DRAFT_STATUS_VARIANTS } from '../../features/outreach/labels'
import { formatTimestamp } from '../../utils/dates'
import { cn } from '../../utils/cn'

export function OutreachPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const drafts = useDrafts()
  const messages = useMessages()

  if (drafts.isPending || messages.isPending) {
    return <Skeleton className="h-96" />
  }

  const draftList = drafts.data ?? []
  const messageList = messages.data ?? []
  const selected = draftList.find((draft) => draft.id === searchParams.get('draft')) ?? draftList[0]
  const timeline = selected ? messageList.filter((message) => message.company.id === selected.company.id) : []

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Outreach</h1>
        <p className="text-sm text-text-muted">Drafts you are working on, and what has been sent.</p>
      </header>

      {!selected ? (
        <EmptyState title="No drafts yet" description="Drafts appear here once you start an outreach message." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <div className="flex flex-col gap-6">
            <nav aria-label="Drafts">
              <ul className="flex flex-col gap-2">
                {draftList.map((draft) => {
                  const isSelected = draft.id === selected.id
                  return (
                    <li key={draft.id}>
                      <button
                        type="button"
                        aria-current={isSelected ? 'true' : undefined}
                        onClick={() => setSearchParams({ draft: draft.id }, { replace: true })}
                        className={cn(
                          'flex w-full flex-col gap-1.5 rounded-card border p-3 text-left transition-colors',
                          isSelected ? 'border-border-strong bg-surface-hover' : 'border-border bg-surface hover:bg-surface-hover',
                        )}
                      >
                        <span className="text-sm font-medium">{draft.company.name}</span>
                        <span className="truncate text-xs text-text-muted">{draft.subject || 'LinkedIn message'}</span>
                        <span className="flex flex-wrap gap-1.5">
                          <Badge>{CHANNEL_LABELS[draft.channel]}</Badge>
                          <Badge variant={DRAFT_STATUS_VARIANTS[draft.status]}>{DRAFT_STATUS_LABELS[draft.status]}</Badge>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </nav>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <DraftEditor key={selected.id} draft={selected} />

            <section aria-labelledby="timeline-title" className="flex flex-col gap-3 rounded-card border border-border bg-surface p-5">
              <h2 id="timeline-title" className="text-base font-semibold">
                History with {selected.company.name}
              </h2>
              {timeline.length === 0 ? (
                <p className="text-sm text-text-muted">No messages yet.</p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {timeline.map((message) => (
                    <li key={message.id} className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-border pl-3 text-sm">
                      <span>
                        <Badge variant={message.direction === 'INBOUND' ? 'success' : 'neutral'}>
                          {message.direction === 'INBOUND' ? 'Reply' : 'Sent'}
                        </Badge>{' '}
                        {message.subject}
                      </span>
                      <time className="text-xs text-text-subtle" dateTime={message.occurredAt}>
                        {formatTimestamp(message.occurredAt)}
                      </time>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  )
}
