import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiRequest } from '../../lib/api'
import type { Job } from '../../types/domain'
import type { JobFilters } from './filters'

// Jobs (docs/API.md §7), real API. The list uses page numbers, as the Jobs page does.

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

/** Builds the query string for the list from the filters in the URL. */
export function jobQuery(filters: JobFilters, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams({ page: String(filters.page), pageSize: String(PAGE_SIZE), ...extra })
  if (filters.q) params.set('q', filters.q)
  if (filters.location) params.set('location', filters.location)
  if (filters.remoteType !== 'ANY') params.set('remoteType', filters.remoteType)
  if (filters.roleType !== 'ANY') params.set('roleType', filters.roleType)
  if (filters.stipendMin !== null) params.set('stipendMin', String(filters.stipendMin))
  if (filters.skill) params.set('skill', filters.skill)
  return params.toString()
}

export function fetchJobs(filters: JobFilters): Promise<JobPage> {
  return apiRequest<JobPage>(`/api/v1/jobs?${jobQuery(filters)}`)
}

export function fetchJob(id: string): Promise<Job | null> {
  return apiRequest<Job>(`/api/v1/jobs/${id}`).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  })
}

export async function setJobBookmark(id: string, bookmarked: boolean): Promise<void> {
  await apiRequest<Job>(`/api/v1/jobs/${id}/bookmark`, { method: bookmarked ? 'PUT' : 'DELETE' })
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
