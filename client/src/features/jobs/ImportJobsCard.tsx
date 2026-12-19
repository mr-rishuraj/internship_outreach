import { useState, type FormEvent } from 'react'
import { apiRequest, ApiError } from '../../lib/api'
import { Button, Card, CardBody } from '../../components/ui'
import { useQueryClient } from '@tanstack/react-query'
import { jobKeys } from './api'

interface ImportSummary {
  dryRun: boolean
  created: number
  updated: number
  skipped: number
  errors: Array<{ row: number; message: string }>
}

/** Import jobs from a CSV file. "Check" shows what would happen without saving anything. */
export function ImportJobsCard() {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [summary, setSummary] = useState<ImportSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(dryRun: boolean) {
    if (!file) return setError('Choose a CSV file first.')
    setBusy(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      const result = await apiRequest<ImportSummary>(`/api/v1/jobs/import${dryRun ? '?dryRun=true' : ''}`, { method: 'POST', body: form })
      setSummary(result)
      if (!dryRun) void queryClient.invalidateQueries({ queryKey: jobKeys.all })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Import failed. Please try again.')
      setSummary(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="border-dashed">
      <CardBody className="flex flex-col gap-3">
        <form
          className="flex flex-wrap items-center gap-3"
          onSubmit={(event: FormEvent<HTMLFormElement>) => {
            event.preventDefault()
            void run(false)
          }}
        >
          <div>
            <p className="text-sm font-medium">Import jobs from a CSV file</p>
            <p className="text-xs text-text-muted">
              Needed columns: title, company, location, applyUrl. Optional: roleType, remoteType, stipendMin, stipendMax, skills (separated by ;), description.
            </p>
          </div>
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="CSV file"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            className="text-sm file:mr-3 file:rounded-control file:border-0 file:bg-surface-hover file:px-3 file:py-1.5"
          />
          <Button type="button" variant="secondary" size="sm" disabled={busy || !file} onClick={() => void run(true)}>
            Check file
          </Button>
          <Button type="submit" size="sm" disabled={busy || !file}>
            {busy ? 'Working…' : 'Import'}
          </Button>
        </form>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        {summary ? (
          <div role="status" className="text-sm">
            <p>
              {summary.dryRun ? 'Check only, nothing saved: ' : 'Imported: '}
              {summary.created} new, {summary.updated} updated, {summary.skipped} skipped.
            </p>
            {summary.errors.length > 0 ? (
              <ul className="mt-2 list-disc pl-5 text-danger">
                {summary.errors.slice(0, 20).map((item) => (
                  <li key={item.row}>
                    Line {item.row}: {item.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </CardBody>
    </Card>
  )
}
