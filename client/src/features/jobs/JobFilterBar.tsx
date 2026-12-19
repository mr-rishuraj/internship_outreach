import { useSetSearchParams } from './useSetSearchParams'
import { Button, Field, Input, Select } from '../../components/ui'
import {
  countActiveFilters,
  DEFAULT_JOB_FILTERS,
  REMOTE_OPTIONS,
  ROLE_TYPE_OPTIONS,
  toJobSearchParams,
  type JobFilters,
} from './filters'

const STIPEND_OPTIONS = [0, 10000, 20000, 30000, 40000]

export interface JobFilterBarProps {
  filters: JobFilters
}

/**
 * Every control writes straight to the URL. The list reads the URL, so there is
 * no separate filter state to keep in sync. Changing a filter resets to page 1.
 */
export function JobFilterBar({ filters }: JobFilterBarProps) {
  const setSearchParams = useSetSearchParams()
  const activeCount = countActiveFilters(filters)

  function update(next: Partial<JobFilters>) {
    setSearchParams(toJobSearchParams({ ...filters, ...next, page: 1 }))
  }

  return (
    <section aria-label="Job filters" className="flex flex-col gap-4 rounded-card border border-border bg-surface p-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Field id="filter-q" label="Keyword">
          <Input
            id="filter-q"
            type="search"
            placeholder="Title or company"
            value={filters.q}
            onChange={(event) => update({ q: event.target.value })}
          />
        </Field>
        <Field id="filter-location" label="Location">
          <Input
            id="filter-location"
            placeholder="City or country"
            value={filters.location}
            onChange={(event) => update({ location: event.target.value })}
          />
        </Field>
        <Field id="filter-remote" label="Work style">
          <Select
            id="filter-remote"
            value={filters.remoteType}
            onChange={(event) => update({ remoteType: event.target.value as JobFilters['remoteType'] })}
          >
            {REMOTE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="filter-role" label="Role">
          <Select id="filter-role" value={filters.roleType} onChange={(event) => update({ roleType: event.target.value })}>
            <option value="ANY">Any role</option>
            {ROLE_TYPE_OPTIONS.map((role) => (
              <option key={role} value={role}>
                {role.charAt(0).toUpperCase() + role.slice(1)}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="filter-stipend" label="Minimum stipend (per month)">
          <Select
            id="filter-stipend"
            value={String(filters.stipendMin ?? 0)}
            onChange={(event) => {
              const value = Number(event.target.value)
              update({ stipendMin: value > 0 ? value : null })
            }}
          >
            {STIPEND_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value === 0 ? 'Any amount' : `₹${value.toLocaleString('en-IN')}+`}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="filter-skill" label="Skill">
          <Input
            id="filter-skill"
            placeholder="e.g. React"
            value={filters.skill}
            onChange={(event) => update({ skill: event.target.value })}
          />
        </Field>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-text-muted" aria-live="polite">
          {activeCount === 0 ? 'No filters applied' : `${activeCount} filter${activeCount === 1 ? '' : 's'} applied`}
        </p>
        <Button
          variant="ghost"
          size="sm"
          disabled={activeCount === 0}
          onClick={() => setSearchParams(toJobSearchParams(DEFAULT_JOB_FILTERS))}
        >
          Clear filters
        </Button>
      </div>
    </section>
  )
}
