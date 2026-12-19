import { Link } from 'react-router'
import { Skeleton } from '../../components/ui'
import { useResumes } from '../resumes/api'
import { useJobMatch, type JobMatch } from './api'

const LABELS: Record<keyof JobMatch['breakdown'], string> = {
  skills: 'Skills',
  role: 'Role',
  experience: 'Experience',
  location: 'Location',
}

/** Score for this job against your primary resume, with the parts it is made of. */
export function MatchPanel({ jobId }: { jobId: string }) {
  const resumes = useResumes()
  const primary = resumes.data?.find((resume) => resume.isPrimary) ?? null
  const match = useJobMatch(jobId, primary?.id ?? null)

  if (resumes.isPending) return <Skeleton className="h-24" />
  if (!primary) {
    return (
      <p className="text-sm text-text-muted">
        Upload a resume and mark it as primary to see how well you fit this role.{' '}
        <Link to="/resumes" className="underline">Go to resumes</Link>
      </p>
    )
  }
  if (match.isPending) return <Skeleton className="h-24" />
  if (match.isError || !match.data) return <p className="text-sm text-text-muted">Could not compute the match right now.</p>

  const m = match.data
  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="flex items-baseline gap-3">
        <span className="text-3xl font-semibold tabular-nums">{m.score}</span>
        <span className="text-text-muted">out of 100, using “{primary.label}”</span>
      </div>
      <p>{m.explanation}</p>
      <ul className="flex flex-col gap-2">
        {(Object.keys(m.breakdown) as Array<keyof JobMatch['breakdown']>).map((key) => (
          <li key={key} className="flex items-center gap-3">
            <span className="w-24 text-text-muted">{LABELS[key]}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-hover" aria-hidden="true">
              <span className="block h-full bg-accent" style={{ width: `${Math.round(m.breakdown[key].score * 100)}%` }} />
            </span>
            <span className="w-10 text-right tabular-nums text-text-muted">{Math.round(m.breakdown[key].score * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
