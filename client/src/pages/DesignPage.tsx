import { useState } from 'react'
import { useTheme } from '../app/useTheme'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  Skeleton,
  Textarea,
  Tooltip,
} from '../components/ui'
import type { ButtonVariant } from '../components/ui'
import { PIPELINE_STATUSES, PIPELINE_STATUS_LABELS, statusBadgeVariant } from '../features/pipeline/statusBadge'

const buttonVariants: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'danger']

/**
 * Dev-only page that shows every primitive in both themes.
 * Open it at /design while developing. Removed or hidden before deployment.
 */
export function DesignPage() {
  const [open, setOpen] = useState(false)
  const { resolvedTheme, setPreference } = useTheme()
  const isDark = resolvedTheme === 'dark'

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 p-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Design system</h1>
          <p className="text-sm text-text-muted">Every primitive, in the current theme.</p>
        </div>
        <Button variant="secondary" onClick={() => setPreference(isDark ? 'light' : 'dark')}>
          {isDark ? 'Switch to light' : 'Switch to dark'}
        </Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Buttons</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-wrap items-center gap-3">
          {buttonVariants.map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
          <Button variant="primary" disabled>
            disabled
          </Button>
          <Button size="sm" variant="secondary">
            small
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Badges</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-wrap gap-2">
          <Badge>neutral</Badge>
          <Badge variant="accent">accent</Badge>
          <Badge variant="success">success</Badge>
          <Badge variant="warning">warning</Badge>
          <Badge variant="danger">danger</Badge>
          <Badge variant="info">info</Badge>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pipeline status badges</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-wrap gap-2">
          {PIPELINE_STATUSES.map((status) => (
            <Badge key={status} variant={statusBadgeVariant(status)}>
              {PIPELINE_STATUS_LABELS[status]}
            </Badge>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Form controls</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-5 md:grid-cols-2">
          <Field id="d-name" label="Company name" hint="As it appears on the website.">
            <Input id="d-name" placeholder="Acme Labs" />
          </Field>
          <Field id="d-email" label="Email" error="Enter a valid email address.">
            <Input id="d-email" type="email" aria-invalid="true" aria-describedby="d-email-message" defaultValue="nope" />
          </Field>
          <Field id="d-style" label="Style">
            <Select id="d-style" defaultValue="concise">
              <option value="concise">Concise</option>
              <option value="formal">Formal</option>
              <option value="enthusiastic">Enthusiastic</option>
            </Select>
          </Field>
          <Field id="d-body" label="Message" hint="Edit before sending.">
            <Textarea id="d-body" placeholder="Hi there, …" />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dialog, tooltip, skeleton, empty state</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <Button onClick={() => setOpen(true)}>Open dialog</Button>
            <Tooltip label="Opens a confirmation first">
              <Button variant="ghost">Hover me</Button>
            </Tooltip>
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
          </div>
          <EmptyState
            title="No jobs saved yet"
            description="Bookmark a job to see it here."
            action={<Button variant="secondary" size="sm">Browse jobs</Button>}
          />
        </CardBody>
      </Card>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Send this email?"
        description="You can edit the draft first. Nothing is sent until you confirm."
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setOpen(false)}>
              Send
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-muted">Sample dialog content.</p>
      </Dialog>
    </div>
  )
}
