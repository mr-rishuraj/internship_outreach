import { useSearchParams } from 'react-router'
import { Button, EmptyState, Skeleton } from '../../components/ui'
import { usePipeline, useMoveEntry } from '../../features/pipeline/api'
import { PipelineBoard } from '../../features/pipeline/PipelineBoard'
import { PipelineTable } from '../../features/pipeline/PipelineTable'

type View = 'board' | 'table'

export function PipelinePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view: View = searchParams.get('view') === 'table' ? 'table' : 'board'
  const { data, isPending, isError, refetch } = usePipeline()
  const move = useMoveEntry()

  function setView(next: View) {
    setSearchParams(next === 'board' ? {} : { view: next }, { replace: true })
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Pipeline</h1>
          <p className="text-sm text-text-muted">
            {data ? `${data.length} companies. Drag a card or use the menu on it to change its status.` : 'Loading…'}
          </p>
        </div>
        <div role="group" aria-label="View" className="inline-flex rounded-control border border-border bg-surface p-0.5">
          {(['board', 'table'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
              className={`h-8 rounded-[calc(var(--radius-control)-2px)] px-3 text-sm font-medium capitalize transition-colors ${
                view === option ? 'bg-surface-hover text-text' : 'text-text-muted hover:text-text'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </header>

      {isError ? (
        <EmptyState
          title="Could not load the pipeline"
          action={<Button size="sm" variant="secondary" onClick={() => void refetch()}>Retry</Button>}
        />
      ) : isPending ? (
        <Skeleton className="h-96" />
      ) : view === 'board' ? (
        <PipelineBoard entries={data} onMove={(id, status) => move.mutate({ id, status })} />
      ) : (
        <PipelineTable entries={data} onMove={(id, status) => move.mutate({ id, status })} />
      )}
    </div>
  )
}
