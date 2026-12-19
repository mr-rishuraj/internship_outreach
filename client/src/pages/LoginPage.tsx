import { Navigate, useSearchParams } from 'react-router'
import { Card, CardBody } from '../components/ui'
import { GOOGLE_LOGIN_URL, useCurrentUser } from '../features/auth/api'

const ERROR_MESSAGES: Record<string, string> = {
  google_denied: 'Sign-in was cancelled.',
  invalid_state: 'That sign-in link has expired. Please try again.',
  invalid_request: 'Something went wrong with the sign-in request. Please try again.',
  not_allowed: 'This Google account is not allowed to use the app.',
  email_not_verified: 'Your Google email address is not verified.',
  google_error: 'Google sign-in failed. Please try again in a moment.',
}

export function LoginPage() {
  const [searchParams] = useSearchParams()
  const { data: user, isPending } = useCurrentUser()
  const errorCode = searchParams.get('error')
  const errorMessage = errorCode ? (ERROR_MESSAGES[errorCode] ?? 'Sign-in failed. Please try again.') : null

  if (!isPending && user) return <Navigate to="/" replace />

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardBody className="flex flex-col gap-5 py-8">
          <div className="flex flex-col gap-1 text-center">
            <h1 className="text-xl font-semibold tracking-tight">Command Centre</h1>
            <p className="text-sm text-text-muted">Sign in to manage your internship search.</p>
          </div>

          {errorMessage ? (
            <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
              {errorMessage}
            </p>
          ) : null}

          <a
            href={GOOGLE_LOGIN_URL}
            className="inline-flex h-9 w-full items-center justify-center rounded-control bg-accent px-3.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover"
          >
            Continue with Google
          </a>
        </CardBody>
      </Card>
    </div>
  )
}
