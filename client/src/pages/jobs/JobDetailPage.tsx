import { Link, useParams } from 'react-router'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, EmptyState, Skeleton } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { BookmarkButton } from '../../features/jobs/BookmarkButton'
import { useJob } from '../../features/jobs/api'
import { employmentLabel, formatDate, formatExperience, formatStipend, remoteLabel } from '../../utils/format'

export function JobDetailPage() {
  const { jobId = '' } = useParams()
  const { data: job, isPending, isError } = useJob(jobId)

  if (isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading job">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-48" />
      </div>
    )
  }

  if (isError || !job) {
    return (
      <EmptyState
        title="Job not found"
        description="This listing may have been removed."
        action={
          <Link to="/jobs">
            <Button variant="secondary" size="sm">Back to jobs</Button>
          </Link>
        }
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <Link to="/jobs" className="inline-flex w-fit items-center gap-1.5 text-sm text-text-muted hover:text-text">
        <Icon name="arrowLeft" size={16} /> All jobs
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
          <Link to={`/companies/${job.company.id}`} className="text-text-muted hover:underline">
            {job.company.name}
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <BookmarkButton jobId={job.id} bookmarked={job.bookmarked} />
          <a href={job.applyUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="primary">
              Apply <Icon name="external" size={16} />
            </Button>
          </a>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>About the role</CardTitle>
            </CardHeader>
            <CardBody className="flex flex-col gap-3 text-sm leading-relaxed text-text-muted">
              {job.description.split('\n\n').map((paragraph) => (
                <p key={paragraph.slice(0, 40)}>{paragraph}</p>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Skills</CardTitle>
            </CardHeader>
            <CardBody className="flex flex-wrap gap-2">
              {job.skills.map((skill) => (
                <Badge key={skill}>{skill}</Badge>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Match score</CardTitle>
            </CardHeader>
            <CardBody>
              <p className="text-sm text-text-muted">
                How well your resume fits this role will appear here. It is built in Stage 2.5.
              </p>
            </CardBody>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card>
            <CardBody className="flex flex-col gap-4 text-sm">
              <Detail label="Stipend" value={formatStipend(job.stipendMin, job.stipendMax, job.currency)} />
              <Detail label="Work style" value={`${remoteLabel(job.remoteType)} · ${job.location}`} icon="mapPin" />
              <Detail label="Type" value={employmentLabel(job.employmentType)} />
              <Detail label="Experience" value={formatExperience(job.experienceMinYears, job.experienceMaxYears)} />
              <Detail label="Status" value={job.status === 'CLOSED' ? 'Closed' : 'Open'} />
            </CardBody>
          </Card>

          <Card>
            <CardBody className="flex flex-col gap-3 text-sm">
              <Detail label="Last verified" value={formatDate(job.lastVerifiedAt)} />
              <a href={job.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-accent-soft-text hover:underline">
                View original listing <Icon name="external" size={14} />
              </a>
            </CardBody>
          </Card>

          <Button variant="secondary" disabled title="Pipeline arrives in Stage 4">
            <Icon name="plus" size={16} /> Add to pipeline
          </Button>
        </aside>
      </div>
    </div>
  )
}

function Detail({ label, value, icon }: { label: string; value: string; icon?: 'mapPin' }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs uppercase tracking-wide text-text-subtle">{label}</span>
      <span className="flex items-center gap-1.5 font-medium text-text">
        {icon ? <Icon name={icon} size={14} className="text-text-muted" /> : null}
        {value}
      </span>
    </div>
  )
}
