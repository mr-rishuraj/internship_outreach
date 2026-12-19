import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../lib/api'
import { Button, Field, Input, Select, Textarea } from '../../components/ui'
import { useAddContact, useAddNote, useCreateCompany, type CompanyInput, type ContactInput } from './api'

const STAGE_OPTIONS = [
  { value: 'OTHER', label: 'Other' },
  { value: 'IDEA', label: 'Idea' },
  { value: 'PRE_SEED', label: 'Pre-seed' },
  { value: 'SEED', label: 'Seed' },
  { value: 'SERIES_A_PLUS', label: 'Series A+' },
  { value: 'GROWTH', label: 'Growth' },
  { value: 'PUBLIC', label: 'Public' },
]

/** Shows the server's message. A duplicate also links to the existing company. */
function ErrorLine({ error }: { error: unknown }) {
  if (!error) return null
  const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
  const existingId =
    error instanceof ApiError && error.code === 'DUPLICATE_COMPANY' ? error.details.find((d) => d.path === 'existingId')?.message : undefined
  const fieldProblems = error instanceof ApiError ? error.details.filter((d) => d.path !== 'existingId') : []
  return (
    <div role="alert" className="flex flex-col gap-1 text-sm text-danger">
      <p>{message}</p>
      {fieldProblems.map((d) => (
        <p key={d.path}>{d.message}</p>
      ))}
      {existingId ? (
        <Link to={`/companies/${existingId}`} className="w-fit underline">
          Open the existing company
        </Link>
      ) : null}
    </div>
  )
}

const EMPTY_COMPANY: CompanyInput = {
  name: '', website: '', industry: '', description: '', stage: 'OTHER', location: '', careersUrl: '', linkedinUrl: '',
}

export function CompanyForm({ onDone }: { onDone?: () => void }) {
  const create = useCreateCompany()
  const [values, setValues] = useState<CompanyInput>(EMPTY_COMPANY)
  const set = (key: keyof CompanyInput) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [key]: event.target.value }))

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    create.mutate(values, {
      onSuccess: () => {
        setValues(EMPTY_COMPANY)
        onDone?.()
      },
    })
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <Field id="co-name" label="Company name">
        <Input id="co-name" required maxLength={120} value={values.name} onChange={set('name')} />
      </Field>
      <Field id="co-website" label="Website" hint="Optional. Used to spot duplicates.">
        <Input id="co-website" type="url" value={values.website} onChange={set('website')} placeholder="https://" />
      </Field>
      <Field id="co-industry" label="Industry">
        <Input id="co-industry" maxLength={80} value={values.industry} onChange={set('industry')} />
      </Field>
      <Field id="co-location" label="Location">
        <Input id="co-location" maxLength={120} value={values.location} onChange={set('location')} />
      </Field>
      <Field id="co-stage" label="Stage">
        <Select id="co-stage" value={values.stage} onChange={set('stage')}>
          {STAGE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="co-careers" label="Careers page" hint="Optional.">
        <Input id="co-careers" type="url" value={values.careersUrl} onChange={set('careersUrl')} placeholder="https://" />
      </Field>
      <div className="sm:col-span-2">
        <Field id="co-description" label="About">
          <Textarea id="co-description" rows={3} maxLength={2000} value={values.description} onChange={set('description')} />
        </Field>
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2">
        <ErrorLine error={create.error} />
        <div>
          <Button type="submit" disabled={create.isPending || values.name.trim() === ''}>
            {create.isPending ? 'Saving…' : 'Add company'}
          </Button>
        </div>
      </div>
    </form>
  )
}

const EMPTY_CONTACT: ContactInput = { fullName: '', title: '', linkedinUrl: '', email: '', isPrimary: false, notes: '' }

export function ContactForm({ companyId }: { companyId: string }) {
  const add = useAddContact(companyId)
  const [values, setValues] = useState<ContactInput>(EMPTY_CONTACT)

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    add.mutate(values, { onSuccess: () => setValues(EMPTY_CONTACT) })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field id="ct-name" label="Name">
        <Input id="ct-name" required maxLength={120} value={values.fullName} onChange={(e) => setValues({ ...values, fullName: e.target.value })} />
      </Field>
      <Field id="ct-title" label="Role">
        <Input id="ct-title" maxLength={120} placeholder="CTO, Founder…" value={values.title} onChange={(e) => setValues({ ...values, title: e.target.value })} />
      </Field>
      <Field id="ct-email" label="Email" hint="Optional.">
        <Input id="ct-email" type="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} />
      </Field>
      <Field id="ct-linkedin" label="LinkedIn profile link" hint="Optional. Paste the link yourself.">
        <Input id="ct-linkedin" type="url" value={values.linkedinUrl} onChange={(e) => setValues({ ...values, linkedinUrl: e.target.value })} />
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={values.isPrimary} onChange={(e) => setValues({ ...values, isPrimary: e.target.checked })} />
        Make this the primary contact
      </label>
      <ErrorLine error={add.error} />
      <Button type="submit" variant="secondary" size="sm" disabled={add.isPending || values.fullName.trim() === ''} className="w-fit">
        {add.isPending ? 'Adding…' : 'Add contact'}
      </Button>
    </form>
  )
}

export function NoteForm({ companyId, contacts }: { companyId: string; contacts: { id: string; fullName: string }[] }) {
  const add = useAddNote(companyId)
  const [body, setBody] = useState('')
  const [contactId, setContactId] = useState('')

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    add.mutate({ body, contactId: contactId || null }, { onSuccess: () => setBody('') })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field id="note-body" label="Note">
        <Textarea id="note-body" rows={3} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>
      {contacts.length > 0 ? (
        <Field id="note-contact" label="About a contact" hint="Optional.">
          <Select id="note-contact" value={contactId} onChange={(e) => setContactId(e.target.value)}>
            <option value="">No specific contact</option>
            {contacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contact.fullName}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <ErrorLine error={add.error} />
      <Button type="submit" variant="secondary" size="sm" disabled={add.isPending || body.trim() === ''} className="w-fit">
        {add.isPending ? 'Saving…' : 'Add note'}
      </Button>
    </form>
  )
}

