import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button, EmptyState } from '../components/ui'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-16">
      <EmptyState
        title="Page not found"
        description="The page you are looking for does not exist or has moved."
        action={
          <Link to="/">
            <Button variant="primary" size="sm">
              Back to dashboard
            </Button>
          </Link>
        }
      />
    </div>
  )
}

/** Shown when a route throws. Keeps the app usable instead of a blank screen. */
export function RouteErrorPage() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : 'Something went wrong while loading this page.'

  return (
    <div className="mx-auto max-w-md py-16">
      <EmptyState
        title="Something went wrong"
        description={message}
        action={
          <Link to="/">
            <Button variant="secondary" size="sm">
              Back to dashboard
            </Button>
          </Link>
        }
      />
    </div>
  )
}
