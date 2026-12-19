import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, apiRequest } from '../../lib/api'

export interface CurrentUser {
  id: string
  email: string
  name: string | null
  avatarUrl: string | null
}

export const authKeys = { me: ['auth', 'me'] as const }

/** The signed-in user, or null when nobody is signed in. Other errors are real errors. */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  try {
    return await apiRequest<CurrentUser>('/api/v1/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export function useCurrentUser() {
  return useQuery({ queryKey: authKeys.me, queryFn: fetchCurrentUser, staleTime: 5 * 60_000 })
}

export function useSignOut() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => apiRequest<{ loggedOut: true }>('/api/v1/auth/logout', { method: 'POST' }),
    onSettled: () => {
      // Drop everything cached for the previous session, so nothing from it stays visible.
      queryClient.clear()
      queryClient.setQueryData(authKeys.me, null)
    },
  })
}

/** Where the Google button sends the browser. A full page load, not a fetch, so the redirect works. */
export const GOOGLE_LOGIN_URL = '/api/v1/auth/google/login'
