import { useSearchParams } from 'react-router'
import { Skeleton, EmptyState, Button } from '../../components/ui'
import { Pagination } from '../../components/ui/Pagination'
import { JobCard } from '../../features/jobs/JobCard'
import { JobFilterBar } from '../../features/jobs/JobFilterBar'
import { DEFAULT_JOB_FILTERS, parseJobFilters, toJobSearchParams } from '../../features/jobs/filters'
import { useJobs } from '../../features/jobs/api'
import { ImportJobsCard } from '../../features/jobs/ImportJobsCard'
import { SyncStartupsCard } from '../../features/ingestion/SyncStartupsCard'
import { useSetSearchParams } from '../../features/jobs/useSetSearchParams'

export function JobsPage() {
  const [searchParams] = useSearchParams()
  const filters = parseJobFilters(searchParams)
  const setSearchParams = useSetSearchParams()
  const { data, isPending, isError, isFetching, refetch } = useJobs(filters)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
        <p className="text-sm text-text-muted">
          {data ? `${data.total} internship${data.total === 1 ? '' : 's'} match your filters` : 'Loading listings…'}
        </p>
      </header>

      <SyncStartupsCard />

      <ImportJobsCard />

      <JobFilterBar filters={filters} />

      {isError ? (
        <EmptyState
          title="Could not load jobs"
          description="Something went wrong on our side. Try again."
          action={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          }
        />
      ) : isPending ? (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Loading jobs">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-40" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No internships match these filters"
          description="Try a broader keyword or remove a filter."
          action={
            <Button variant="secondary" size="sm" onClick={() => setSearchParams(toJobSearchParams(DEFAULT_JOB_FILTERS))}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <div className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
          <ul className="grid gap-4 md:grid-cols-2">
            {data.items.map((job) => (
              <li key={job.id}>
                <JobCard job={job} />
              </li>
            ))}
          </ul>
          <div className="mt-6">
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              onPageChange={(page) => setSearchParams(toJobSearchParams({ ...filters, page }))}
            />
          </div>
        </div>
      )}
    </div>
  )
}
