import { Link } from 'react-router'
import { Badge, Card, CardBody } from '../../components/ui'
import { employmentLabel, formatExperience, formatStipend, remoteLabel } from '../../utils/format'
import type { Job } from '../../types/domain'
import { BookmarkButton } from './BookmarkButton'

const MAX_SKILLS_SHOWN = 4

export function JobCard({ job }: { job: Job }) {
  const hiddenSkills = job.skills.length - MAX_SKILLS_SHOWN

  return (
    <Card className="transition-colors hover:border-border-strong">
      <CardBody className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <Link to={`/jobs/${job.id}`} className="truncate font-medium text-text hover:underline">
              {job.title}
            </Link>
            <Link to={`/companies/${job.company.id}`} className="truncate text-sm text-text-muted hover:underline">
              {job.company.name}
            </Link>
          </div>
          <BookmarkButton jobId={job.id} bookmarked={job.bookmarked} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge>{remoteLabel(job.remoteType)}</Badge>
          <Badge>{employmentLabel(job.employmentType)}</Badge>
          <Badge>{job.location}</Badge>
          {job.status === 'CLOSED' ? <Badge variant="danger">Closed</Badge> : null}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-muted">
          <span>{formatStipend(job.stipendMin, job.stipendMax, job.currency)}</span>
          <span>{formatExperience(job.experienceMinYears, job.experienceMaxYears)}</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {job.skills.slice(0, MAX_SKILLS_SHOWN).map((skill) => (
            <span key={skill} className="rounded-control bg-surface-raised px-2 py-0.5 text-xs text-text-muted">
              {skill}
            </span>
          ))}
          {hiddenSkills > 0 ? <span className="px-1 text-xs text-text-subtle">+{hiddenSkills}</span> : null}
        </div>
      </CardBody>
    </Card>
  )
}
