import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/api'
import type { Profile } from '../../types/domain'

// Profile (docs/API.md §5). GET and PUT /api/v1/profile.

export const profileKeys = { all: ['profile'] as const }

export function fetchProfile(): Promise<Profile> {
  return apiRequest<Profile>('/api/v1/profile')
}

export async function saveProfile(profile: Profile): Promise<void> {
  await apiRequest<Profile>('/api/v1/profile', { method: 'PUT', body: JSON.stringify(profile) })
}

export function useProfile() {
  return useQuery({ queryKey: profileKeys.all, queryFn: fetchProfile })
}

export function useSaveProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: saveProfile,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: profileKeys.all }),
  })
}
