import { useState, type DragEvent } from 'react'
import { Link } from 'react-router'
import { Badge } from '../../components/ui'
import type { PipelineEntry, PipelineStatus } from '../../types/domain'
import { formatCalendarDate, formatTimestamp, todayIso } from '../../utils/dates'
import { cn } from '../../utils/cn'
import { isFollowUpDue } from './rules'
import { PIPELINE_STATUS_LABELS, PIPELINE_STATUSES, statusBadgeVariant } from './statusBadge'

export interface PipelineBoardProps {
  entries: PipelineEntry[]
  onMove: (id: string, status: PipelineStatus) => void
}

const DRAG_TYPE = 'text/plain'

/**
 * Kanban board: one column per status. Cards can be dragged between columns, or
 * moved with the keyboard through the select on each card (the accessible route).
 */
export function PipelineBoard({ entries, onMove }: PipelineBoardProps) {
  const [dropTarget, setDropTarget] = useState<PipelineStatus | null>(null)
  const today = todayIso()

  function handleDrop(event: DragEvent<HTMLElement>, status: PipelineStatus) {
    event.preventDefault()
    setDropTarget(null)
    const id = event.dataTransfer.getData(DRAG_TYPE)
    const entry = entries.find((item) => item.id === id)
    if (entry && entry.status !== status) onMove(id, status)
  }

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
      <div className="flex min-w-max gap-3">
        {PIPELINE_STATUSES.map((status) => {
          const columnEntries = entries.filter((entry) => entry.status === status)
          const isDropTarget = dropTarget === status

          return (
            <section
              key={status}
              aria-labelledby={`col-${status}`}
              onDragOver={(event) => {
                event.preventDefault()
                if (dropTarget !== status) setDropTarget(status)
              }}
              onDragLeave={() => setDropTarget((current) => (current === status ? null : current))}
              onDrop={(event) => handleDrop(event, status)}
              className={cn(
                'flex w-64 shrink-0 flex-col gap-2 rounded-card border border-border bg-surface-raised/60 p-2 transition-colors',
                isDropTarget && 'border-accent bg-accent-soft/50',
              )}
            >
              <header className="flex items-center justify-between gap-2 px-1 py-1">
                <h2 id={`col-${status}`} className="text-sm font-medium">
                  <Badge variant={statusBadgeVariant(status)}>{PIPELINE_STATUS_LABELS[status]}</Badge>
                </h2>
                <span className="text-xs text-text-subtle" aria-label={`${columnEntries.length} companies`}>
                  {columnEntries.length}
                </span>
              </header>

              <ul className="flex min-h-16 flex-col gap-2">
                {columnEntries.map((entry) => (
                  <li key={entry.id}>
                    <article
                      draggable
                      onDragStart={(event) => {
                        event.dataTransfer.setData(DRAG_TYPE, entry.id)
                        event.dataTransfer.effectAllowed = 'move'
                      }}
                      className="flex cursor-grab flex-col gap-2 rounded-control border border-border bg-surface p-3 shadow-sm active:cursor-grabbing"
                    >
                      <Link to={`/companies/${entry.company.id}`} className="text-sm font-medium hover:underline">
                        {entry.company.name}
                      </Link>
                      {entry.jobTitle ? <p className="text-xs text-text-muted">{entry.jobTitle}</p> : null}

                      <div className="flex flex-wrap gap-1.5 text-xs text-text-muted">
                        {entry.nextFollowUpAt ? (
                          <span className={cn(isFollowUpDue(entry, today) && 'font-medium text-warning')}>
                            Follow up {formatCalendarDate(entry.nextFollowUpAt)}
                          </span>
                        ) : null}
                        {entry.interviewAt ? <span>Interview {formatTimestamp(entry.interviewAt)}</span> : null}
                      </div>

                      <label className="flex items-center gap-2 text-xs text-text-subtle">
                        <span className="sr-only">Move {entry.company.name} to</span>
                        <select
                          value={entry.status}
                          onChange={(event) => onMove(entry.id, event.target.value as PipelineStatus)}
                          className="h-7 w-full rounded-control border border-border bg-surface px-1.5 text-xs text-text"
                        >
                          {PIPELINE_STATUSES.map((option) => (
                            <option key={option} value={option}>
                              {PIPELINE_STATUS_LABELS[option]}
                            </option>
                          ))}
                        </select>
                      </label>
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
