import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Badge, Input, Select } from '../../components/ui'
import type { PipelineEntry, PipelineStatus } from '../../types/domain'
import { formatCalendarDate, formatTimestamp, todayIso } from '../../utils/dates'
import { cn } from '../../utils/cn'
import { isFollowUpDue } from './rules'
import { PIPELINE_STATUS_LABELS, PIPELINE_STATUSES, statusBadgeVariant } from './statusBadge'

type SortKey = 'company' | 'status' | 'followUp'

export interface PipelineTableProps {
  entries: PipelineEntry[]
  onMove: (id: string, status: PipelineStatus) => void
}

export function PipelineTable({ entries, onMove }: PipelineTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('followUp')
  const [descending, setDescending] = useState(false)
  const [statusFilter, setStatusFilter] = useState<PipelineStatus | 'ALL'>('ALL')
  const [dueOnly, setDueOnly] = useState(false)
  const [search, setSearch] = useState('')
  const today = todayIso()

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    const filtered = entries.filter(
      (entry) =>
        (statusFilter === 'ALL' || entry.status === statusFilter) &&
        (!dueOnly || isFollowUpDue(entry, today)) &&
        (!term || entry.company.name.toLowerCase().includes(term) || (entry.jobTitle ?? '').toLowerCase().includes(term)),
    )
    const compare = (a: PipelineEntry, b: PipelineEntry): number => {
      switch (sortKey) {
        case 'company':
          return a.company.name.localeCompare(b.company.name)
        case 'status':
          return PIPELINE_STATUSES.indexOf(a.status) - PIPELINE_STATUSES.indexOf(b.status)
        case 'followUp':
          // Entries without a follow-up date always sort last.
          return (a.nextFollowUpAt ?? '9999').localeCompare(b.nextFollowUpAt ?? '9999')
      }
    }
    const sorted = [...filtered].sort(compare)
    return descending ? sorted.reverse() : sorted
  }, [entries, sortKey, descending, statusFilter, dueOnly, search, today])

  function sortBy(key: SortKey) {
    if (key === sortKey) setDescending((value) => !value)
    else {
      setSortKey(key)
      setDescending(false)
    }
  }

  const ariaSort = (key: SortKey) =>
    sortKey === key ? (descending ? 'descending' : 'ascending') : 'none'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-64">
          <Input type="search" aria-label="Search pipeline" placeholder="Company or role" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="w-full sm:w-56">
          <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as PipelineStatus | 'ALL')}>
            <option value="ALL">All statuses</option>
            {PIPELINE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {PIPELINE_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </div>
        <label className="flex h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={dueOnly} onChange={(e) => setDueOnly(e.target.checked)} className="size-4 accent-[var(--accent)]" />
          Follow-up due only
        </label>
      </div>

      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-text-subtle">
            <tr>
              <SortHeader label="Company" active={sortKey === 'company'} ariaSort={ariaSort('company')} onClick={() => sortBy('company')} />
              <th scope="col" className="px-4 py-2.5 font-medium">Role</th>
              <SortHeader label="Status" active={sortKey === 'status'} ariaSort={ariaSort('status')} onClick={() => sortBy('status')} />
              <SortHeader label="Follow-up" active={sortKey === 'followUp'} ariaSort={ariaSort('followUp')} onClick={() => sortBy('followUp')} />
              <th scope="col" className="px-4 py-2.5 font-medium">Interview</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-text-muted">
                  Nothing matches these filters.
                </td>
              </tr>
            ) : (
              rows.map((entry) => (
                <tr key={entry.id} className="hover:bg-surface-hover">
                  <td className="px-4 py-3">
                    <Link to={`/companies/${entry.company.id}`} className="font-medium hover:underline">
                      {entry.company.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-text-muted">{entry.jobTitle ?? '—'}</td>
                  <td className="px-4 py-3">
                    <label className="flex items-center gap-2">
                      <span className="sr-only">Status for {entry.company.name}</span>
                      <Badge variant={statusBadgeVariant(entry.status)}>{PIPELINE_STATUS_LABELS[entry.status]}</Badge>
                      <select
                        value={entry.status}
                        onChange={(e) => onMove(entry.id, e.target.value as PipelineStatus)}
                        className="h-7 rounded-control border border-border bg-surface px-1 text-xs"
                      >
                        {PIPELINE_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {PIPELINE_STATUS_LABELS[status]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </td>
                  <td className={cn('px-4 py-3', isFollowUpDue(entry, today) ? 'font-medium text-warning' : 'text-text-muted')}>
                    {entry.nextFollowUpAt ? formatCalendarDate(entry.nextFollowUpAt) : '—'}
                  </td>
                  <td className="px-4 py-3 text-text-muted">{entry.interviewAt ? formatTimestamp(entry.interviewAt) : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SortHeader({ label, active, ariaSort, onClick }: { label: string; active: boolean; ariaSort: string; onClick: () => void }) {
  return (
    <th scope="col" aria-sort={ariaSort as 'ascending' | 'descending' | 'none'} className="px-4 py-2.5 font-medium">
      <button type="button" onClick={onClick} className={cn('inline-flex items-center gap-1 uppercase', active && 'text-text')}>
        {label}
        <span aria-hidden="true">{active ? (ariaSort === 'descending' ? '↓' : '↑') : ''}</span>
      </button>
    </th>
  )
}
