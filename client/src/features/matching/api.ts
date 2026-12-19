import { useQuery } from '@tanstack/react-query'
import { apiRequest, ApiError } from '../../lib/api'

// Match score for one job and one resume (docs/API.md §8).

export interface JobMatch {
  score: number
  breakdown: Record<'skills' | 'role' | 'experience' | 'location', { score: number; weight: number }>
  matchedSkills: string[]
  missingSkills: string[]
  explanation: string
  algorithmVersion: string
}

export function useJobMatch(jobId: string, resumeId: string | null) {
  return useQuery({
    queryKey: ['matching', 'job', jobId, resumeId],
    enabled: Boolean(resumeId),
    queryFn: () => apiRequest<JobMatch>(`/api/v1/jobs/${jobId}/match?resumeId=${resumeId}`),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 1,
  })
}
