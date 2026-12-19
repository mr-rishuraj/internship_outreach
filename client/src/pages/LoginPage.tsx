import { Button, Card, CardBody } from '../components/ui'

/**
 * Sign-in screen. The Google button is inert until Session 2.2 wires up OAuth.
 */
export function LoginPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <Card className="w-full max-w-sm">
        <CardBody className="flex flex-col gap-5 py-8">
          <div className="flex flex-col gap-1 text-center">
            <h1 className="text-xl font-semibold tracking-tight">Command Centre</h1>
            <p className="text-sm text-text-muted">Sign in to manage your internship search.</p>
          </div>
          <Button variant="secondary" disabled className="w-full">
            Continue with Google
          </Button>
          <p className="text-center text-xs text-text-subtle">Google sign-in is added in Session 2.2.</p>
        </CardBody>
      </Card>
    </div>
  )
}
