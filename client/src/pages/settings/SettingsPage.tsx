import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Field, Select } from '../../components/ui'
import { useTheme } from '../../app/useTheme'
import type { ThemePreference } from '../../app/ThemeContext'

export function SettingsPage() {
  const { preference, setPreference } = useTheme()

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-text-muted">Account, Gmail and how the app looks.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
        </CardHeader>
        <CardBody className="flex flex-col gap-3 text-sm">
          <p className="text-text-muted">Sign-in with Google is added in Session 2.2. Until then the app has no account to show.</p>
          <Button variant="secondary" disabled className="w-fit">Sign out</Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Gmail</CardTitle>
          <Badge>Not connected</Badge>
        </CardHeader>
        <CardBody className="flex flex-col gap-3 text-sm">
          <p className="text-text-muted">
            Connecting Gmail lets the app send your approved emails from your own account. Your password is never stored, and tokens never reach the browser.
          </p>
          <Button variant="primary" disabled title="Connection is built in Stage 3.1" className="w-fit">
            Connect Gmail
          </Button>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-5 md:max-w-sm">
          <Field id="settings-theme" label="Theme">
            <Select id="settings-theme" value={preference} onChange={(e) => setPreference(e.target.value as ThemePreference)}>
              <option value="system">Match my system</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </Select>
          </Field>
        </CardBody>
      </Card>
    </div>
  )
}
