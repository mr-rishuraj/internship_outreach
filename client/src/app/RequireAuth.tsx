import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useCurrentUser } from '../features/auth/api'
import { Skeleton } from '../components/ui'

/**
 * Route guard. Pages inside it render only for a signed-in user; everyone else
 * is sent to /login. The server still checks every request, so this is for
 * the user experience, not for security.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { data: user, isPending, isError } = useCurrentUser()
  const location = useLocation()

  if (isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-8" aria-busy="true" aria-label="Checking sign-in">
        <Skeleton className="h-8 w-48" />
      </div>
    )
  }

  if (isError || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}
