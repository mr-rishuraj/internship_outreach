import { useParams } from 'react-router'
import { PagePlaceholder } from '../components/layout/PagePlaceholder'

// Each page below is a stub that keeps the layout and routes working.
// Its owning session replaces the stub with the real page.

export function DashboardPage() {
  return (
    <PagePlaceholder
      title="Dashboard"
      description="Your internship search at a glance."
      comingIn="Session 1.4"
    />
  )
}

export function JobsPage() {
  return <PagePlaceholder title="Jobs" description="Search and bookmark internships." comingIn="Session 1.3" />
}

export function JobDetailPage() {
  const { jobId } = useParams()
  return (
    <PagePlaceholder
      title="Job details"
      description={`Job ${jobId ?? ''}`}
      comingIn="Session 1.3"
    />
  )
}

export function CompaniesPage() {
  return (
    <PagePlaceholder title="Companies" description="Companies you are researching or applying to." comingIn="Session 1.3" />
  )
}

export function CompanyDetailPage() {
  const { companyId } = useParams()
  return (
    <PagePlaceholder
      title="Company"
      description={`Company ${companyId ?? ''}`}
      comingIn="Session 1.3"
    />
  )
}

export function PipelinePage() {
  return <PagePlaceholder title="Pipeline" description="Every company, from discovered to closed." comingIn="Session 1.4" />
}

export function OutreachPage() {
  return <PagePlaceholder title="Outreach" description="Drafts, sent emails and messages." comingIn="Session 1.4" />
}

export function ResumesPage() {
  return <PagePlaceholder title="Resumes" description="Your resume versions." comingIn="Session 1.4" />
}

export function ProfilePage() {
  return <PagePlaceholder title="Profile" description="Your details and skills." comingIn="Session 1.4" />
}

export function SettingsPage() {
  return <PagePlaceholder title="Settings" description="Account, Gmail and preferences." comingIn="Session 1.4" />
}
