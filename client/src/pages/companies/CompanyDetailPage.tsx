import { Link, useParams } from 'react-router'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, EmptyState, Skeleton } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { JobCard } from '../../features/jobs/JobCard'
import { useCompany, useCompanyContacts, useCompanyJobs, useCompanyNotes, useDeleteNote, useSetPrimaryContact } from '../../features/companies/api'
import { ContactForm, NoteForm } from '../../features/companies/CompanyForms'
import { formatDate, stageLabel } from '../../utils/format'

export function CompanyDetailPage() {
  const { companyId = '' } = useParams()
  const company = useCompany(companyId)
  const contacts = useCompanyContacts(companyId)
  const notes = useCompanyNotes(companyId)
  const jobs = useCompanyJobs(companyId)
  const setPrimary = useSetPrimaryContact(companyId)
  const deleteNote = useDeleteNote(companyId)

  if (company.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading company">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  if (company.isError || !company.data) {
    return (
      <EmptyState
        title="Company not found"
        description="It may have been deleted."
        action={
          <Link to="/companies">
            <Button variant="secondary" size="sm">Back to companies</Button>
          </Link>
        }
      />
    )
  }

  const c = company.data

  return (
    <div className="flex flex-col gap-6">
      <Link to="/companies" className="inline-flex w-fit items-center gap-1.5 text-sm text-text-muted hover:text-text">
        <Icon name="arrowLeft" size={16} /> All companies
      </Link>

      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{c.name}</h1>
          <Badge variant="accent">{stageLabel(c.stage)}</Badge>
        </div>
        <p className="text-text-muted">
          {c.industry} · <Icon name="mapPin" size={14} className="inline align-[-2px]" /> {c.location}
        </p>
        <div className="flex flex-wrap gap-2">
          {c.website ? <ExternalLink href={c.website} label="Website" /> : null}
          {c.careersUrl ? <ExternalLink href={c.careersUrl} label="Careers page" /> : null}
          {c.linkedinUrl ? <ExternalLink href={c.linkedinUrl} label="LinkedIn" /> : null}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>About</CardTitle>
            </CardHeader>
            <CardBody className="text-sm leading-relaxed text-text-muted">{c.description}</CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Open roles</CardTitle>
            </CardHeader>
            <CardBody className="flex flex-col gap-4">
              {jobs.isPending ? (
                <Skeleton className="h-24" />
              ) : jobs.data && jobs.data.length > 0 ? (
                <ul className="grid gap-4 md:grid-cols-2">
                  {jobs.data.map((job) => (
                    <li key={job.id}>
                      <JobCard job={job} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-text-muted">No open roles listed. You can still reach out to the team.</p>
              )}
            </CardBody>
          </Card>
        </div>

        <aside className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Contacts</CardTitle>
            </CardHeader>
            <CardBody className="flex flex-col gap-4">
              {contacts.isPending ? (
                <Skeleton className="h-20" />
              ) : contacts.data && contacts.data.length > 0 ? (
                <ul className="flex flex-col gap-4">
                  {contacts.data.map((contact) => (
                    <li key={contact.id} className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{contact.fullName}</span>
                        {contact.isPrimary ? <Badge variant="accent">Primary</Badge> : null}
                      </div>
                      <span className="text-sm text-text-muted">{contact.title}</span>
                      {contact.linkedinUrl ? (
                        <a href={contact.linkedinUrl} target="_blank" rel="noopener noreferrer" className="w-fit text-sm text-accent-soft-text hover:underline">
                          LinkedIn profile
                        </a>
                      ) : null}
                      {contact.notes ? <p className="text-sm text-text-subtle">{contact.notes}</p> : null}
                      {!contact.isPrimary ? (
                        <button
                          type="button"
                          onClick={() => setPrimary.mutate(contact.id)}
                          disabled={setPrimary.isPending}
                          className="w-fit text-xs text-text-muted underline hover:text-text"
                        >
                          Make primary
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-text-muted">No contacts yet.</p>
              )}
              <div className="border-t border-border pt-4">
                <ContactForm companyId={companyId} />
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardBody className="flex flex-col gap-4">
              {notes.isPending ? (
                <Skeleton className="h-16" />
              ) : notes.data && notes.data.length > 0 ? (
                <ul className="flex flex-col gap-4">
                  {notes.data.map((note) => (
                    <li key={note.id} className="flex flex-col gap-1 border-l-2 border-border pl-3">
                      <p className="text-sm">{note.body}</p>
                      <div className="flex items-center gap-3 text-xs text-text-subtle">
                        <time dateTime={note.createdAt}>{formatDate(note.createdAt)}</time>
                        <button
                          type="button"
                          onClick={() => deleteNote.mutate(note.id)}
                          disabled={deleteNote.isPending}
                          className="underline hover:text-danger"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-text-muted">No notes yet.</p>
              )}
              <div className="border-t border-border pt-4">
                <NoteForm companyId={companyId} contacts={(contacts.data ?? []).map((c) => ({ id: c.id, fullName: c.fullName }))} />
              </div>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  )
}

function ExternalLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-control border border-border bg-surface px-2.5 py-1 text-sm text-text-muted hover:text-text">
      {label} <Icon name="external" size={14} />
    </a>
  )
}
