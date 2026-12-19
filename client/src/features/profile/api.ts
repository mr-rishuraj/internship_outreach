import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MOCK_PROFILE } from '../../mock/pipeline'
import { delay } from '../../mock/delay'
import type { Profile } from '../../types/domain'

// PLACEHOLDER API (docs/API.md §5). Stage 2.3 replaces these with real requests.

export const profileKeys = { all: ['profile'] as const }

export async function fetchProfile(): Promise<Profile> {
  await delay()
  return { ...MOCK_PROFILE, preferredRoleTypes: [...MOCK_PROFILE.preferredRoleTypes] }
}

export async function saveProfile(profile: Profile): Promise<void> {
  await delay(300)
  Object.assign(MOCK_PROFILE, profile)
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
