import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Card, CardBody, CardHeader, CardTitle, EmptyState, Field, Input, Select, Skeleton } from '../../components/ui'
import { useProfile, useSaveProfile } from '../../features/profile/api'
import { profileSchema, type ProfileFormInput, type ProfileFormValues } from '../../features/profile/schema'
import { REMOTE_OPTIONS, ROLE_TYPE_OPTIONS } from '../../features/jobs/filters'
import { formatList } from '../../utils/lists'

export function ProfilePage() {
  const { data, isPending, isError } = useProfile()

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="text-sm text-text-muted">What you are looking for. Used to rank jobs and write outreach.</p>
      </header>

      {isError ? (
        <EmptyState title="Could not load your profile" />
      ) : isPending ? (
        <Skeleton className="h-96" />
      ) : (
        <ProfileForm
          initial={{
            headline: data.headline,
            location: data.location,
            preferredRoleTypes: formatList(data.preferredRoleTypes),
            remotePreference: data.remotePreference,
            minStipendMonthly: data.minStipendMonthly === null ? '' : String(data.minStipendMonthly),
          }}
        />
      )}
    </div>
  )
}

function ProfileForm({ initial }: { initial: ProfileFormInput }) {
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const save = useSaveProfile()

  const form = useForm<ProfileFormInput, unknown, ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: initial,
  })
  const { register, handleSubmit, formState } = form

  function onSubmit(values: ProfileFormValues) {
    save.mutate(values, { onSuccess: () => setSavedMessage('Profile saved.') })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>About you</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-5">
          <Field id="profile-headline" label="Headline" hint="One line that describes you." error={formState.errors.headline?.message}>
            <Input id="profile-headline" aria-invalid={!!formState.errors.headline} {...register('headline', { onChange: () => setSavedMessage(null) })} />
          </Field>
          <Field id="profile-location" label="Location" error={formState.errors.location?.message}>
            <Input id="profile-location" aria-invalid={!!formState.errors.location} {...register('location')} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>What you are looking for</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-5 md:grid-cols-2">
          <Field
            id="profile-roles"
            label="Role types"
            hint={`Up to 5, separated by commas. Options: ${ROLE_TYPE_OPTIONS.join(', ')}.`}
            error={formState.errors.preferredRoleTypes?.message}
          >
            <Input id="profile-roles" aria-invalid={!!formState.errors.preferredRoleTypes} {...register('preferredRoleTypes')} />
          </Field>
          <Field id="profile-remote" label="Work style" error={formState.errors.remotePreference?.message}>
            <Select id="profile-remote" {...register('remotePreference')}>
              {REMOTE_OPTIONS.filter((option) => option.value !== 'ANY').map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="profile-stipend" label="Minimum stipend (₹ per month)" hint="Leave empty if it does not matter." error={formState.errors.minStipendMonthly?.message}>
            <Input id="profile-stipend" inputMode="numeric" placeholder="20000" aria-invalid={!!formState.errors.minStipendMonthly} {...register('minStipendMonthly')} />
          </Field>
        </CardBody>
      </Card>

      <footer className="flex items-center justify-end gap-3">
        {savedMessage && !formState.isDirty ? <span role="status" className="text-sm text-text-muted">{savedMessage}</span> : null}
        <Button type="submit" variant="primary" disabled={!formState.isDirty || formState.isSubmitting}>
          {formState.isSubmitting ? 'Saving…' : 'Save profile'}
        </Button>
      </footer>
    </form>
  )
}
