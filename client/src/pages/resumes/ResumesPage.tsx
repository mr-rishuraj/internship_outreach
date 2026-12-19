import { useState, type FormEvent } from 'react'
import { ApiError } from '../../lib/api'
import { Badge, Button, Card, CardBody, EmptyState, Field, Input, Skeleton } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { ResumeEditor } from '../../features/resumes/ResumeEditor'
import {
  resumeFileUrl,
  useDeleteResume,
  useResumes,
  useSetPrimaryResume,
  useUploadResume,
} from '../../features/resumes/api'
import type { Resume } from '../../types/domain'
import { formatCalendarDate } from '../../utils/dates'
import { cn } from '../../utils/cn'

const PARSE_MESSAGES: Record<Resume['parseStatus'], string> = {
  PENDING: 'Reading this resume…',
  PARSED: 'Skills and projects were read from this PDF. Check them before relying on them.',
  FAILED: 'Could not read this PDF automatically. Fill the sections in by hand.',
  SKIPPED: 'AI extraction is not set up yet. Fill the sections in by hand.',
}

function UploadCard() {
  const upload = useUploadResume()
  const [label, setLabel] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!file) return setError('Choose a PDF file first.')
    upload.mutate(
      { file, label: label.trim() || file.name.replace(/\.pdf$/i, '') },
      {
        onSuccess: () => {
          setFile(null)
          setLabel('')
          event.currentTarget.reset()
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Upload failed. Please try again.'),
      },
    )
  }

  return (
    <Card className="border-dashed">
      <CardBody>
        <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-4">
          <div className="flex items-center gap-3">
            <Icon name="resumes" size={22} className="text-text-subtle" />
            <div>
              <p className="text-sm font-medium">Upload a PDF resume</p>
              <p className="text-xs text-text-muted">Up to 5 MB. Text-based PDFs work best.</p>
            </div>
          </div>
          <div className="min-w-48 flex-1">
          <Field id="resume-label" label="Name for this version">
            <Input id="resume-label" value={label} onChange={(event) => setLabel(event.target.value)} maxLength={60} placeholder="Backend 2026" />
          </Field>
          </div>
          <div className="min-w-48 flex-1">
          <Field id="resume-file" label="PDF file">
            <input
              id="resume-file"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="text-sm file:mr-3 file:rounded-control file:border-0 file:bg-surface-hover file:px-3 file:py-1.5"
            />
          </Field>
          </div>
          <Button type="submit" variant="secondary" size="sm" disabled={upload.isPending}>
            {upload.isPending ? 'Uploading…' : 'Upload'}
          </Button>
          {error ? (
            <p role="alert" className="w-full text-sm text-danger">
              {error}
            </p>
          ) : null}
        </form>
      </CardBody>
    </Card>
  )
}

export function ResumesPage() {
  const { data: resumes, isPending, isError } = useResumes()
  const setPrimary = useSetPrimaryResume()
  const remove = useDeleteResume()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (isPending) return <Skeleton className="h-96" />
  if (isError) return <EmptyState title="Could not load resumes" />

  if (resumes.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
          <p className="text-sm text-text-muted">Keep a version for each kind of role. One is used by default.</p>
        </header>
        <UploadCard />
        <EmptyState title="No resumes yet" description="Upload a PDF to get started." />
      </div>
    )
  }

  const selected = resumes.find((resume) => resume.id === selectedId) ?? resumes.find((r) => r.isPrimary) ?? resumes[0]

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
        <p className="text-sm text-text-muted">Keep a version for each kind of role. One is used by default.</p>
      </header>

      <UploadCard />

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <nav aria-label="Resume versions">
          <ul className="flex flex-col gap-2">
            {resumes.map((resume) => {
              const isSelected = resume.id === selected.id
              return (
                <li key={resume.id}>
                  <button
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => setSelectedId(resume.id)}
                    className={cn(
                      'flex w-full flex-col gap-1.5 rounded-card border p-3 text-left transition-colors',
                      isSelected ? 'border-border-strong bg-surface-hover' : 'border-border bg-surface hover:bg-surface-hover',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{resume.label}</span>
                      {resume.isPrimary ? <Badge variant="accent">Primary</Badge> : null}
                    </span>
                    <span className="truncate text-xs text-text-muted">{resume.fileName}</span>
                    <span className="text-xs text-text-subtle">Updated {formatCalendarDate(resume.updatedAt.slice(0, 10))}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-text-muted">{PARSE_MESSAGES[selected.parseStatus]}</p>
            <div className="flex flex-wrap gap-2">
              <a
                href={resumeFileUrl(selected.id)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center rounded-control border border-border px-3 text-sm hover:bg-surface-hover"
              >
                Open PDF
              </a>
              {!selected.isPrimary ? (
                <Button variant="secondary" size="sm" disabled={setPrimary.isPending} onClick={() => setPrimary.mutate(selected.id)}>
                  Set as primary
                </Button>
              ) : null}
              <Button
                variant="danger"
                size="sm"
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Delete "${selected.label}"? The PDF is removed too.`)) remove.mutate(selected.id)
                }}
              >
                Delete
              </Button>
            </div>
          </div>
          <ResumeEditor key={selected.id} resume={selected} />
        </div>
      </div>
    </div>
  )
}
