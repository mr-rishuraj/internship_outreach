import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MOCK_RESUMES } from '../../mock/pipeline'
import { delay } from '../../mock/delay'
import type { Resume } from '../../types/domain'

// PLACEHOLDER API (docs/API.md §6). Stage 2.3 replaces these with real requests.

export const resumeKeys = { all: ['resumes'] as const }

export async function fetchResumes(): Promise<Resume[]> {
  await delay()
  return MOCK_RESUMES.map((resume) => ({ ...resume, skills: [...resume.skills], projects: [...resume.projects] }))
}

export async function saveResume(resume: Resume): Promise<void> {
  await delay(300)
  const index = MOCK_RESUMES.findIndex((item) => item.id === resume.id)
  if (index === -1) throw new Error(`Resume ${resume.id} not found`)
  MOCK_RESUMES[index] = { ...resume, updatedAt: new Date().toISOString() }
}

export async function setPrimaryResume(id: string): Promise<void> {
  await delay(200)
  MOCK_RESUMES.forEach((resume) => {
    resume.isPrimary = resume.id === id
  })
}

export function useResumes() {
  return useQuery({ queryKey: resumeKeys.all, queryFn: fetchResumes })
}

export function useSaveResume() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveResume,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: resumeKeys.all }),
  })
}

export function useSetPrimaryResume() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: setPrimaryResume,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: resumeKeys.all }),
  })
}
