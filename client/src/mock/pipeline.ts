// PLACEHOLDER DATA. Pipeline entries, drafts, messages, activity, resumes and profile.
// Dates are fixed around 19 Dec 2026 so the due and upcoming lists are predictable.
import type { ActivityEntry, OutreachDraft, OutreachMessage, PipelineEntry, Profile, Resume } from '../types/domain'

export const MOCK_PIPELINE: PipelineEntry[] = [
  { id: 'pl-1', company: { id: 'co-northwind', name: 'Northwind Labs' }, jobTitle: 'Backend Engineering Intern', status: 'INTERVIEW_SCHEDULED', lastContactedAt: '2026-12-10T10:00:00.000Z', nextFollowUpAt: null, interviewAt: '2026-12-22T10:30:00.000Z', updatedAt: '2026-12-17T09:00:00.000Z' },
  { id: 'pl-2', company: { id: 'co-brightpath', name: 'Brightpath AI' }, jobTitle: 'ML Platform Intern', status: 'REPLIED', lastContactedAt: '2026-12-08T09:00:00.000Z', nextFollowUpAt: '2026-12-19', interviewAt: null, updatedAt: '2026-12-15T09:00:00.000Z' },
  { id: 'pl-3', company: { id: 'co-lumen', name: 'Lumen Robotics' }, jobTitle: 'Full-stack Intern (Ops Dashboard)', status: 'FOLLOW_UP_REQUIRED', lastContactedAt: '2026-12-02T08:00:00.000Z', nextFollowUpAt: '2026-12-17', interviewAt: null, updatedAt: '2026-12-17T09:00:00.000Z' },
  { id: 'pl-4', company: { id: 'co-paperline', name: 'Paperline' }, jobTitle: 'Frontend Intern', status: 'CONTACTED', lastContactedAt: '2026-12-14T11:00:00.000Z', nextFollowUpAt: '2026-12-21', interviewAt: null, updatedAt: '2026-12-14T11:00:00.000Z' },
  { id: 'pl-5', company: { id: 'co-orbit', name: 'Orbit Data' }, jobTitle: 'Data Engineering Intern', status: 'EMAIL_DRAFTED', lastContactedAt: null, nextFollowUpAt: null, interviewAt: null, updatedAt: '2026-12-16T09:00:00.000Z' },
  { id: 'pl-6', company: { id: 'co-helix', name: 'Helix Commerce' }, jobTitle: 'Frontend Intern (Experimentation)', status: 'SHORTLISTED', lastContactedAt: null, nextFollowUpAt: null, interviewAt: null, updatedAt: '2026-12-12T09:00:00.000Z' },
  { id: 'pl-7', company: { id: 'co-tidewater', name: 'Tidewater Health' }, jobTitle: null, status: 'CONTACT_IDENTIFIED', lastContactedAt: null, nextFollowUpAt: null, interviewAt: null, updatedAt: '2026-12-09T09:00:00.000Z' },
  { id: 'pl-8', company: { id: 'co-quarry', name: 'Quarry Finance' }, jobTitle: 'Software Engineering Intern', status: 'DISCOVERED', lastContactedAt: null, nextFollowUpAt: null, interviewAt: null, updatedAt: '2026-12-05T09:00:00.000Z' },
  { id: 'pl-9', company: { id: 'co-kestrel', name: 'Kestrel Security' }, jobTitle: 'Detection Engineering Intern', status: 'REJECTED', lastContactedAt: '2026-11-25T09:00:00.000Z', nextFollowUpAt: null, interviewAt: null, updatedAt: '2026-12-01T09:00:00.000Z' },
  { id: 'pl-10', company: { id: 'co-marrow', name: 'Marrow Bio' }, jobTitle: null, status: 'CLOSED', lastContactedAt: '2026-10-02T09:00:00.000Z', nextFollowUpAt: null, interviewAt: null, updatedAt: '2026-11-01T09:00:00.000Z' },
]

export const MOCK_DRAFTS: OutreachDraft[] = [
  {
    id: 'dr-1', company: { id: 'co-lumen', name: 'Lumen Robotics' }, contactName: 'Mara Vogt', channel: 'EMAIL', style: 'CONCISE',
    subject: 'Summer programme: a question about the ops dashboard role',
    body: 'Hi Mara,\n\nI am a final-year student building full-stack projects with React and PostgreSQL. The ops dashboard internship matches the kind of work I have been doing.\n\nWould it be possible to share the programme dates? Happy to send my resume.\n\nThank you,\nAlex',
    status: 'DRAFT', updatedAt: '2026-12-16T09:00:00.000Z',
  },
  {
    id: 'dr-2', company: { id: 'co-paperline', name: 'Paperline' }, contactName: 'Noor Haddad', channel: 'LINKEDIN_DM', style: 'ENTHUSIASTIC',
    subject: '', body: 'Hi Noor, I loved the offline sync work on Paperline. I built a small offline-first notes app as a learning project and would love to hear how your team approaches conflict handling.',
    status: 'SENT', updatedAt: '2026-12-14T11:00:00.000Z',
  },
  {
    id: 'dr-3', company: { id: 'co-orbit', name: 'Orbit Data' }, contactName: 'Kiran Desai', channel: 'EMAIL', style: 'TECHNICAL',
    subject: 'Streaming pipelines and a SQL project', body: 'Hello Kiran,\n\n(Draft body goes here once generation is available in Stage 3.)',
    status: 'DRAFT', updatedAt: '2026-12-16T09:00:00.000Z',
  },
  {
    id: 'dr-4', company: { id: 'co-brightpath', name: 'Brightpath AI' }, contactName: 'Sara Lindqvist', channel: 'EMAIL', style: 'FORMAL',
    subject: 'Follow-up on the ML Platform internship', body: 'Dear Sara,\n\nThank you for your reply. I wanted to follow up on the ML Platform internship.\n\nKind regards,\nAlex',
    status: 'SEND_FAILED', updatedAt: '2026-12-08T09:00:00.000Z',
  },
]

export const MOCK_MESSAGES: OutreachMessage[] = [
  { id: 'msg-1', company: { id: 'co-brightpath', name: 'Brightpath AI' }, direction: 'OUTBOUND', channel: 'EMAIL', subject: 'ML Platform internship', occurredAt: '2026-12-08T09:00:00.000Z' },
  { id: 'msg-2', company: { id: 'co-brightpath', name: 'Brightpath AI' }, direction: 'INBOUND', channel: 'EMAIL', subject: 'Re: ML Platform internship', occurredAt: '2026-12-12T15:20:00.000Z' },
  { id: 'msg-3', company: { id: 'co-paperline', name: 'Paperline' }, direction: 'OUTBOUND', channel: 'LINKEDIN_DM', subject: 'Offline sync', occurredAt: '2026-12-14T11:00:00.000Z' },
  { id: 'msg-4', company: { id: 'co-lumen', name: 'Lumen Robotics' }, direction: 'OUTBOUND', channel: 'EMAIL', subject: 'Summer programme', occurredAt: '2026-12-02T08:00:00.000Z' },
  { id: 'msg-5', company: { id: 'co-lumen', name: 'Lumen Robotics' }, direction: 'INBOUND', channel: 'EMAIL', subject: 'Re: Summer programme', occurredAt: '2026-12-04T10:00:00.000Z' },
  { id: 'msg-6', company: { id: 'co-northwind', name: 'Northwind Labs' }, direction: 'OUTBOUND', channel: 'EMAIL', subject: 'Backend internship', occurredAt: '2026-12-10T10:00:00.000Z' },
  { id: 'msg-7', company: { id: 'co-northwind', name: 'Northwind Labs' }, direction: 'INBOUND', channel: 'EMAIL', subject: 'Re: Backend internship', occurredAt: '2026-12-11T09:00:00.000Z' },
  { id: 'msg-8', company: { id: 'co-kestrel', name: 'Kestrel Security' }, direction: 'OUTBOUND', channel: 'EMAIL', subject: 'Detection engineering', occurredAt: '2026-11-25T09:00:00.000Z' },
  { id: 'msg-9', company: { id: 'co-marrow', name: 'Marrow Bio' }, direction: 'OUTBOUND', channel: 'EMAIL', subject: 'Lab data tooling', occurredAt: '2026-10-02T09:00:00.000Z' },
  { id: 'msg-10', company: { id: 'co-helix', name: 'Helix Commerce' }, direction: 'OUTBOUND', channel: 'EMAIL', subject: 'Frontend internship', occurredAt: '2026-12-03T09:00:00.000Z' },
]

export const MOCK_ACTIVITY: ActivityEntry[] = [
  { id: 'act-1', summary: 'Northwind Labs moved to Interview scheduled', createdAt: '2026-12-17T09:00:00.000Z' },
  { id: 'act-2', summary: 'Reply received from Brightpath AI', createdAt: '2026-12-12T15:20:00.000Z' },
  { id: 'act-3', summary: 'Message sent to Paperline (LinkedIn)', createdAt: '2026-12-14T11:00:00.000Z' },
  { id: 'act-4', summary: 'Resume "Backend 2026" updated', createdAt: '2026-12-13T18:00:00.000Z' },
  { id: 'act-5', summary: 'Follow-up date set for Lumen Robotics', createdAt: '2026-12-17T09:00:00.000Z' },
  { id: 'act-6', summary: 'Job added: Data Engineering Intern at Orbit Data', createdAt: '2026-12-16T09:00:00.000Z' },
]

export const MOCK_RESUMES: Resume[] = [
  {
    id: 'rs-1', label: 'Backend 2026', fileName: 'resume-backend.pdf', isPrimary: true, parseStatus: 'PARSED', parseError: null,
    skills: ['Go', 'PostgreSQL', 'Docker', 'TypeScript'],
    projects: [
      { name: 'Rate limiter service', description: 'Token-bucket limiter with Redis, load-tested to 5k requests per second.', technologies: ['Go', 'Redis'], url: 'https://github.com/example/rate-limiter' },
      { name: 'Scheduling API', description: 'REST API for appointment slots with conflict checks.', technologies: ['Node.js', 'PostgreSQL'], url: '' },
    ],
    updatedAt: '2026-12-13T18:00:00.000Z',
  },
  {
    id: 'rs-2', label: 'Full-stack 2026', fileName: 'resume-fullstack.pdf', isPrimary: false, parseStatus: 'PARSED', parseError: null,
    skills: ['React', 'TypeScript', 'Node.js', 'CSS'],
    projects: [
      { name: 'Offline notes app', description: 'Offline-first notes with conflict-free sync.', technologies: ['React', 'IndexedDB'], url: '' },
    ],
    updatedAt: '2026-11-30T18:00:00.000Z',
  },
]

export const MOCK_PROFILE: Profile = {
  headline: 'Final-year computer science student. Backend and full-stack projects.',
  location: 'Pune, India',
  preferredRoleTypes: ['backend', 'fullstack'],
  remotePreference: 'HYBRID',
  minStipendMonthly: 20000,
}
