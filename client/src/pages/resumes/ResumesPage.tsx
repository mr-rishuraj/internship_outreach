import { useState } from 'react'
import { Badge, Button, Card, CardBody, EmptyState, Skeleton } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { ResumeEditor } from '../../features/resumes/ResumeEditor'
import { useResumes, useSetPrimaryResume } from '../../features/resumes/api'
import { formatCalendarDate } from '../../utils/dates'
import { cn } from '../../utils/cn'

export function ResumesPage() {
  const { data: resumes, isPending, isError } = useResumes()
  const setPrimary = useSetPrimaryResume()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (isPending) return <Skeleton className="h-96" />
  if (isError) return <EmptyState title="Could not load resumes" />

  const selected = resumes.find((resume) => resume.id === selectedId) ?? resumes.find((r) => r.isPrimary) ?? resumes[0]

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
        <p className="text-sm text-text-muted">Keep a version for each kind of role. One is used by default.</p>
      </header>

      <Card className="border-dashed">
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Icon name="resumes" size={22} className="text-text-subtle" />
            <div>
              <p className="text-sm font-medium">Upload a PDF resume</p>
              <p className="text-xs text-text-muted">Upload and text extraction arrive in Stage 2.3.</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" disabled>
            Choose PDF
          </Button>
        </CardBody>
      </Card>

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
          {!selected.isPrimary ? (
            <div className="flex justify-end">
              <Button variant="secondary" size="sm" disabled={setPrimary.isPending} onClick={() => setPrimary.mutate(selected.id)}>
                Set as primary
              </Button>
            </div>
          ) : null}
          <ResumeEditor key={selected.id} resume={selected} />
        </div>
      </div>
    </div>
  )
}
