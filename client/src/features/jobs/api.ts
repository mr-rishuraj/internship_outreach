import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MOCK_JOBS } from '../../mock/jobs'
import { delay } from '../../mock/delay'
import { readBookmarkedIds, writeBookmarked } from '../../mock/store'
import type { Job } from '../../types/domain'
import type { JobFilters } from './filters'

// PLACEHOLDER API. Same function names and return shapes the real API will use.
// Stage 2 replaces the bodies with fetch() calls to /api/v1/jobs.

export const PAGE_SIZE = 8

export interface JobPage {
  items: Job[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export const jobKeys = {
  all: ['jobs'] as const,
  lists: () => ['jobs', 'list'] as const,
  list: (filters: JobFilters) => ['jobs', 'list', filters] as const,
  detail: (id: string) => ['jobs', 'detail', id] as const,
}

function withBookmarks(jobs: Job[]): Job[] {
  const bookmarked = readBookmarkedIds()
  return jobs.map((job) => ({ ...job, bookmarked: bookmarked.has(job.id) }))
}

function matchesFilters(job: Job, filters: JobFilters): boolean {
  if (filters.q) {
    const haystack = `${job.title} ${job.company.name}`.toLowerCase()
    if (!haystack.includes(filters.q.toLowerCase())) return false
  }
  if (filters.location && !job.location.toLowerCase().includes(filters.location.toLowerCase())) return false
  if (filters.remoteType !== 'ANY' && job.remoteType !== filters.remoteType) return false
  if (filters.roleType !== 'ANY' && job.roleType !== filters.roleType) return false
  if (filters.stipendMin !== null) {
    const top = job.stipendMax ?? job.stipendMin
    if (top === null || top < filters.stipendMin) return false
  }
  if (filters.skill) {
    const wanted = filters.skill.toLowerCase()
    if (!job.skills.some((skill) => skill.toLowerCase() === wanted)) return false
  }
  return true
}

export async function fetchJobs(filters: JobFilters): Promise<JobPage> {
  await delay()
  const matching = withBookmarks(MOCK_JOBS)
    .filter((job) => matchesFilters(job, filters))
    .sort((a, b) => b.firstSeenAt.localeCompare(a.firstSeenAt))

  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE))
  const page = Math.min(filters.page, pageCount)
  const start = (page - 1) * PAGE_SIZE

  return {
    items: matching.slice(start, start + PAGE_SIZE),
    total: matching.length,
    page,
    pageSize: PAGE_SIZE,
    pageCount,
  }
}

export async function fetchJob(id: string): Promise<Job | null> {
  await delay()
  const job = withBookmarks(MOCK_JOBS).find((item) => item.id === id)
  return job ?? null
}

export async function setJobBookmark(id: string, bookmarked: boolean): Promise<void> {
  await delay(200)
  writeBookmarked(id, bookmarked)
}

export function useJobs(filters: JobFilters) {
  return useQuery({
    queryKey: jobKeys.list(filters),
    queryFn: () => fetchJobs(filters),
    // Keep the old list on screen while the next page or filter loads.
    placeholderData: keepPreviousData,
  })
}

export function useJob(id: string) {
  return useQuery({
    queryKey: jobKeys.detail(id),
    queryFn: () => fetchJob(id),
  })
}

/**
 * Bookmark toggle with an optimistic update: the star flips immediately, and
 * flips back if the save fails.
 */
export function useToggleBookmark() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, bookmarked }: { id: string; bookmarked: boolean }) => setJobBookmark(id, bookmarked),

    onMutate: async ({ id, bookmarked }) => {
      await queryClient.cancelQueries({ queryKey: jobKeys.all })
      const previousLists = queryClient.getQueriesData<JobPage>({ queryKey: jobKeys.lists() })
      const previousDetail = queryClient.getQueryData<Job | null>(jobKeys.detail(id))

      queryClient.setQueriesData<JobPage>({ queryKey: jobKeys.lists() }, (page) =>
        page
          ? { ...page, items: page.items.map((job) => (job.id === id ? { ...job, bookmarked } : job)) }
          : page,
      )
      queryClient.setQueryData<Job | null>(jobKeys.detail(id), (job) =>
        job ? { ...job, bookmarked } : job,
      )

      return { previousLists, previousDetail }
    },

    onError: (_error, { id }, context) => {
      context?.previousLists.forEach(([key, data]) => queryClient.setQueryData(key, data))
      queryClient.setQueryData(jobKeys.detail(id), context?.previousDetail)
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: jobKeys.all })
    },
  })
}
