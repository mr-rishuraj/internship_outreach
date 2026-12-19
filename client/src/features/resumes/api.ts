import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/api'
import type { Resume } from '../../types/domain'

// Resumes (docs/API.md §6). Every call goes to /api/v1/resumes.

export const resumeKeys = { all: ['resumes'] as const }

export function fetchResumes(): Promise<Resume[]> {
  return apiRequest<Resume[]>('/api/v1/resumes')
}

/** Saves the editable parts of a resume. Lists are sent whole and replace the saved list. */
export async function saveResume(resume: Resume): Promise<void> {
  await apiRequest<Resume>(`/api/v1/resumes/${resume.id}`, {
    method: 'PATCH',
    body: JSON.stringify({ label: resume.label, skills: resume.skills, projects: resume.projects }),
  })
}

export async function setPrimaryResume(id: string): Promise<void> {
  await apiRequest<Resume>(`/api/v1/resumes/${id}/primary`, { method: 'POST' })
}

export async function uploadResume(input: { file: File; label: string }): Promise<Resume> {
  const form = new FormData()
  form.append('file', input.file)
  form.append('label', input.label)
  return apiRequest<Resume>('/api/v1/resumes', { method: 'POST', body: form })
}

export async function deleteResume(id: string): Promise<void> {
  await apiRequest<{ deleted: true }>(`/api/v1/resumes/${id}`, { method: 'DELETE' })
}

/** Where the browser opens the PDF. Same origin, so the session cookie is sent. */
export function resumeFileUrl(id: string): string {
  return `/api/v1/resumes/${id}/file`
}

export function useResumes() {
  return useQuery({ queryKey: resumeKeys.all, queryFn: fetchResumes })
}

function useInvalidateResumes() {
  const queryClient = useQueryClient()
  return () => void queryClient.invalidateQueries({ queryKey: resumeKeys.all })
}

export function useSaveResume() {
  const invalidate = useInvalidateResumes()
  return useMutation({ mutationFn: saveResume, onSettled: invalidate })
}

export function useSetPrimaryResume() {
  const invalidate = useInvalidateResumes()
  return useMutation({ mutationFn: setPrimaryResume, onSettled: invalidate })
}

export function useUploadResume() {
  const invalidate = useInvalidateResumes()
  return useMutation({ mutationFn: uploadResume, onSettled: invalidate })
}

export function useDeleteResume() {
  const invalidate = useInvalidateResumes()
  return useMutation({ mutationFn: deleteResume, onSettled: invalidate })
}
