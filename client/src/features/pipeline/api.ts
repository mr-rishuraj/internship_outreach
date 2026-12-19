import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MOCK_PIPELINE } from '../../mock/pipeline'
import { delay } from '../../mock/delay'
import type { PipelineEntry, PipelineStatus } from '../../types/domain'

// PLACEHOLDER API (docs/API.md §11). Stage 4 swaps the bodies for real requests.

export const pipelineKeys = { all: ['pipeline'] as const }

export async function fetchPipeline(): Promise<PipelineEntry[]> {
  await delay()
  return MOCK_PIPELINE.map((entry) => ({ ...entry }))
}

export async function moveEntry(id: string, status: PipelineStatus): Promise<void> {
  await delay(250)
  const entry = MOCK_PIPELINE.find((item) => item.id === id)
  if (!entry) throw new Error(`Pipeline entry ${id} not found`)
  entry.status = status
  entry.updatedAt = new Date().toISOString()
}

export function usePipeline() {
  return useQuery({ queryKey: pipelineKeys.all, queryFn: fetchPipeline })
}

/**
 * Change one entry's status. The card moves immediately; if the save fails it
 * snaps back and the error is raised to the caller.
 */
export function useMoveEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: PipelineStatus }) => moveEntry(id, status),

    onMutate: async ({ id, status }) => {
      await queryClient.cancelQueries({ queryKey: pipelineKeys.all })
      const previous = queryClient.getQueryData<PipelineEntry[]>(pipelineKeys.all)
      queryClient.setQueryData<PipelineEntry[]>(pipelineKeys.all, (entries) =>
        entries?.map((entry) => (entry.id === id ? { ...entry, status } : entry)),
      )
      return { previous }
    },

    onError: (_error, _variables, context) => {
      queryClient.setQueryData(pipelineKeys.all, context?.previous)
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: pipelineKeys.all })
    },
  })
}
