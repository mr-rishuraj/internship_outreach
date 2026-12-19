import { useState } from 'react'
import { ApiError } from '../../lib/api'
import { Badge, Button, Card, CardBody, Input, Select } from '../../components/ui'
import { useIngestionRuns, useRunIngestion, type AdapterId, type RunIngestionResponse } from './api'

type SourceChoice = 'all' | AdapterId

export function SyncStartupsCard() {
  const [source, setSource] = useState<SourceChoice>('all')
  const [maxAgeYears, setMaxAgeYears] = useState(6)
  const [minTeamSize, setMinTeamSize] = useState(5)
  const [maxTeamSize, setMaxTeamSize] = useState(250)
  const [internshipsOnly, setInternshipsOnly] = useState(false)
  const [lastResult, setLastResult] = useState<RunIngestionResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runMutation = useRunIngestion()
  const runsQuery = useIngestionRuns(3)

  async function trigger(dryRun: boolean) {
    setError(null)
    const adapters: AdapterId[] = source === 'all' ? ['yc-ats', 'hn-hiring'] : [source]
    try {
      const res = await runMutation.mutateAsync({
        adapters,
        dryRun,
        maxAgeYears,
        minTeamSize,
        maxTeamSize,
        allowUnknownSize: true,
        internshipsOnly,
      })
      setLastResult(res)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Startup sync failed. Please try again.')
    }
  }

  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Auto-discover recently funded startups (5–7 yr benchmark)</p>
            <p className="text-xs text-text-muted">
              Pulls public YC/ATS boards (Ashby, Greenhouse, Lever) &amp; HN Who is Hiring. Skips 10+ yr legacy giants and 1–2 person teams.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={runMutation.isPending}
              onClick={() => void trigger(true)}
            >
              Dry run
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={runMutation.isPending}
              onClick={() => void trigger(false)}
            >
              {runMutation.isPending ? 'Syncing…' : 'Sync startups'}
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Source
            <Select value={source} onChange={(e) => setSource(e.target.value as SourceChoice)}>
              <option value="all">All (YC+ATS &amp; HN)</option>
              <option value="yc-ats">YC + Public ATS only</option>
              <option value="hn-hiring">HN Who is Hiring only</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Max startup age (yrs)
            <Input
              type="number"
              min={1}
              max={10}
              value={maxAgeYears}
              onChange={(e) => setMaxAgeYears(Number(e.target.value) || 6)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Min team size
            <Input
              type="number"
              min={1}
              max={500}
              value={minTeamSize}
              onChange={(e) => setMinTeamSize(Number(e.target.value) || 5)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Max team size
            <Input
              type="number"
              min={5}
              max={1000}
              value={maxTeamSize}
              onChange={(e) => setMaxTeamSize(Number(e.target.value) || 250)}
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-xs text-text-muted">
            <input
              type="checkbox"
              checked={internshipsOnly}
              onChange={(e) => setInternshipsOnly(e.target.checked)}
            />
            Internships only
          </label>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        {lastResult ? (
          <div role="status" className="flex flex-col gap-1 text-sm">
            <p className="font-medium">
              {lastResult.dryRun ? 'Dry run preview (nothing saved):' : 'Sync complete:'}
            </p>
            <ul className="flex flex-col gap-1 text-xs text-text-muted">
              {lastResult.results.map((item) => (
                <li key={item.adapterId} className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.status === 'SUCCEEDED' ? 'success' : 'danger'}>{item.status}</Badge>
                  <span className="font-medium text-text">{item.sourceName}</span>
                  <span>
                    {item.fetched} fetched → {item.passedStartupFilter} passed age/size → {item.passedRoleFilter} matched
                    ({item.created} new, {item.updated} updated)
                  </span>
                  {item.errorMessage ? <span className="text-danger">{item.errorMessage}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {runsQuery.data && runsQuery.data.length > 0 ? (
          <div className="border-t border-border pt-2 text-xs text-text-muted">
            Recent runs:{' '}
            {runsQuery.data
              .map((r) => `${r.source.name} (${r.createdCount} new / ${r.updatedCount} upd)`)
              .join(' · ')}
          </div>
        ) : null}
      </CardBody>
    </Card>
  )
}
