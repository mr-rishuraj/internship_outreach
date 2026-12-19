import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/api'
import { jobKeys } from '../jobs/api'

export type AdapterId = 'yc-ats' | 'hn-hiring'

export interface RunIngestionPayload {
  adapters: AdapterId[]
  dryRun: boolean
  maxAgeYears: number
  minTeamSize: number
  maxTeamSize: number
  allowUnknownSize: boolean
  internshipsOnly: boolean
}

export interface AdapterRunSummary {
  adapterId: AdapterId
  sourceName: string
  runId: string | null
  status: 'SUCCEEDED' | 'FAILED'
  fetched: number
  passedStartupFilter: number
  passedRoleFilter: number
  created: number
  updated: number
  skipped: number
  errorMessage: string | null
}

export interface RunIngestionResponse {
  dryRun: boolean
  results: AdapterRunSummary[]
}

export interface IngestionRunItem {
  id: string
  startedAt: string
  finishedAt: string | null
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED'
  fetchedCount: number
  createdCount: number
  updatedCount: number
  errorMessage: string | null
  source: { id: string; name: string; kind: string }
}

export const ingestionKeys = {
  runs: ['ingestion', 'runs'] as const,
}

export function useIngestionRuns(limit = 5) {
  return useQuery({
    queryKey: [...ingestionKeys.runs, limit],
    queryFn: () => apiRequest<IngestionRunItem[]>(`/api/v1/ingestion/runs?limit=${limit}`),
  })
}

export function useRunIngestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: RunIngestionPayload) =>
      apiRequest<RunIngestionResponse>('/api/v1/ingestion/run', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      if (!data.dryRun) {
        void queryClient.invalidateQueries({ queryKey: jobKeys.all })
        void queryClient.invalidateQueries({ queryKey: ['companies'] })
        void queryClient.invalidateQueries({ queryKey: ingestionKeys.runs })
      }
    },
  })
}
