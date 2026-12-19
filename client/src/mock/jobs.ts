// PLACEHOLDER DATA. Fictional internship listings for building the UI.
// Delete this folder once the pages read from the real API (Stage 2).
import type { EmploymentType, Job, RemoteType } from '../types/domain'
import { MOCK_COMPANIES } from './companies'

type JobSeed = {
  id: string
  company: string // company id from MOCK_COMPANIES
  title: string
  roleType: string
  location: string
  remoteType: RemoteType
  stipend: [number, number] | null
  skills: string[]
  experience: [number, number]
  employmentType?: EmploymentType
  status?: Job['status']
  bookmarked?: boolean
}

const SEEDS: JobSeed[] = [
  { id: 'job-01', company: 'co-northwind', title: 'Backend Engineering Intern', roleType: 'backend', location: 'Bengaluru', remoteType: 'HYBRID', stipend: [25000, 35000], skills: ['Go', 'PostgreSQL', 'Docker'], experience: [0, 1] },
  { id: 'job-02', company: 'co-northwind', title: 'Developer Relations Intern', roleType: 'other', location: 'Bengaluru', remoteType: 'ONSITE', stipend: [20000, 25000], skills: ['Technical writing', 'TypeScript'], experience: [0, 1] },
  { id: 'job-03', company: 'co-brightpath', title: 'Data Science Intern', roleType: 'data', location: 'Remote (India)', remoteType: 'REMOTE', stipend: [30000, 40000], skills: ['Python', 'SQL', 'NLP'], experience: [0, 2] },
  { id: 'job-04', company: 'co-brightpath', title: 'ML Platform Intern', roleType: 'ml', location: 'Remote (India)', remoteType: 'REMOTE', stipend: [35000, 45000], skills: ['Python', 'Docker', 'Kubernetes'], experience: [1, 2], bookmarked: true },
  { id: 'job-05', company: 'co-tidewater', title: 'Frontend Engineering Intern', roleType: 'frontend', location: 'Pune', remoteType: 'HYBRID', stipend: [18000, 22000], skills: ['React', 'TypeScript', 'Accessibility'], experience: [0, 1] },
  { id: 'job-06', company: 'co-tidewater', title: 'Backend Intern (Scheduling)', roleType: 'backend', location: 'Pune', remoteType: 'ONSITE', stipend: [20000, 24000], skills: ['Go', 'PostgreSQL'], experience: [0, 1], status: 'CLOSED' },
  { id: 'job-07', company: 'co-lumen', title: 'Firmware Intern', roleType: 'embedded', location: 'Berlin', remoteType: 'ONSITE', stipend: null, skills: ['C', 'Embedded Linux'], experience: [0, 1] },
  { id: 'job-08', company: 'co-lumen', title: 'Full-stack Intern (Ops Dashboard)', roleType: 'fullstack', location: 'Berlin', remoteType: 'HYBRID', stipend: [1200, 1600], skills: ['TypeScript', 'React', 'Node.js', 'PostgreSQL'], experience: [0, 2] },
  { id: 'job-09', company: 'co-quarry', title: 'Software Engineering Intern', roleType: 'fullstack', location: 'Hyderabad', remoteType: 'ONSITE', stipend: [15000, 20000], skills: ['JavaScript', 'Node.js', 'Testing'], experience: [0, 1] },
  { id: 'job-10', company: 'co-helix', title: 'Frontend Intern (Experimentation)', roleType: 'frontend', location: 'Remote', remoteType: 'REMOTE', stipend: [25000, 30000], skills: ['React', 'TypeScript', 'CSS'], experience: [0, 1] },
  { id: 'job-11', company: 'co-helix', title: 'Data Analytics Intern', roleType: 'data', location: 'Remote', remoteType: 'REMOTE', stipend: [20000, 26000], skills: ['SQL', 'Python', 'Dashboards'], experience: [0, 1], employmentType: 'PART_TIME' },
  { id: 'job-12', company: 'co-orbit', title: 'Data Engineering Intern', roleType: 'data', location: 'Chennai', remoteType: 'HYBRID', stipend: [22000, 28000], skills: ['Python', 'SQL', 'Airflow'], experience: [0, 2] },
  { id: 'job-13', company: 'co-orbit', title: 'Backend Intern (Streaming)', roleType: 'backend', location: 'Chennai', remoteType: 'ONSITE', stipend: [24000, 30000], skills: ['Java', 'Kafka', 'PostgreSQL'], experience: [1, 2] },
  { id: 'job-14', company: 'co-kestrel', title: 'Detection Engineering Intern', roleType: 'security', location: 'Bengaluru', remoteType: 'ONSITE', stipend: [20000, 25000], skills: ['Python', 'Linux', 'Networking'], experience: [0, 1] },
  { id: 'job-15', company: 'co-paperline', title: 'Frontend Intern', roleType: 'frontend', location: 'Remote', remoteType: 'REMOTE', stipend: [18000, 24000], skills: ['React', 'TypeScript', 'Design systems'], experience: [0, 1], bookmarked: true },
  { id: 'job-16', company: 'co-paperline', title: 'Mobile Intern (React Native)', roleType: 'mobile', location: 'Remote', remoteType: 'REMOTE', stipend: null, skills: ['React Native', 'TypeScript'], experience: [0, 1], employmentType: 'CONTRACT' },
  { id: 'job-17', company: 'co-northwind', title: 'Site Reliability Intern', roleType: 'devops', location: 'Bengaluru', remoteType: 'HYBRID', stipend: [28000, 34000], skills: ['Kubernetes', 'Terraform', 'Observability'], experience: [1, 2], status: 'UNKNOWN' },
  { id: 'job-18', company: 'co-brightpath', title: 'Frontend Intern (Review Tool)', roleType: 'frontend', location: 'Remote (India)', remoteType: 'REMOTE', stipend: [22000, 26000], skills: ['React', 'TypeScript', 'Testing'], experience: [0, 1] },
  { id: 'job-19', company: 'co-helix', title: 'Full-stack Intern', roleType: 'fullstack', location: 'Remote', remoteType: 'REMOTE', stipend: [26000, 32000], skills: ['TypeScript', 'Node.js', 'React', 'PostgreSQL'], experience: [0, 2] },
  { id: 'job-20', company: 'co-quarry', title: 'Security Intern', roleType: 'security', location: 'Hyderabad', remoteType: 'HYBRID', stipend: [15000, 18000], skills: ['Python', 'OWASP'], experience: [0, 1], status: 'CLOSED' },
  { id: 'job-21', company: 'co-lumen', title: 'Computer Vision Intern', roleType: 'ml', location: 'Berlin', remoteType: 'ONSITE', stipend: [1000, 1400], skills: ['Python', 'PyTorch', 'OpenCV'], experience: [1, 2] },
  { id: 'job-22', company: 'co-tidewater', title: 'QA Automation Intern', roleType: 'testing', location: 'Pune', remoteType: 'ONSITE', stipend: [15000, 18000], skills: ['Playwright', 'TypeScript'], experience: [0, 1] },
  { id: 'job-23', company: 'co-orbit', title: 'Product Analytics Intern', roleType: 'data', location: 'Remote (India)', remoteType: 'REMOTE', stipend: [18000, 22000], skills: ['SQL', 'Excel', 'Storytelling'], experience: [0, 1] },
  { id: 'job-24', company: 'co-northwind', title: 'Technical Writing Intern', roleType: 'other', location: 'Remote (India)', remoteType: 'REMOTE', stipend: [12000, 15000], skills: ['Technical writing', 'Markdown'], experience: [0, 1], employmentType: 'PART_TIME' },
]

/** Stable, fictional "last verified" dates so the list looks realistic. */
const VERIFIED_DATES = ['2026-12-18', '2026-12-15', '2026-12-10', '2026-12-02', '2026-11-25']

export const MOCK_JOBS: Job[] = SEEDS.map((seed, index) => {
  const company = MOCK_COMPANIES.find((c) => c.id === seed.company)
  if (!company) throw new Error(`Mock job ${seed.id} references unknown company ${seed.company}`)

  return {
    id: seed.id,
    company: { id: company.id, name: company.name },
    title: seed.title,
    description: `${seed.title} at ${company.name}. Work on real features with a small team, pair with mentors, and ship code that reaches users within weeks.\n\nYou will: build and test features across the stack, review pull requests, and document what you learn.\n\nWe are looking for: curiosity, clear written communication, and a willingness to ask good questions.`,
    location: seed.location,
    remoteType: seed.remoteType,
    employmentType: seed.employmentType ?? 'INTERNSHIP',
    roleType: seed.roleType,
    experienceMinYears: seed.experience[0],
    experienceMaxYears: seed.experience[1],
    stipendMin: seed.stipend ? seed.stipend[0] : null,
    stipendMax: seed.stipend ? seed.stipend[1] : null,
    currency: seed.id === 'job-07' || seed.id === 'job-08' || seed.id === 'job-21' ? 'EUR' : 'INR',
    skills: seed.skills,
    applyUrl: `${company.website ?? 'https://example.com'}/jobs/${seed.id}`,
    sourceUrl: `${company.website ?? 'https://example.com'}/careers`,
    status: seed.status ?? 'ACTIVE',
    firstSeenAt: `2026-11-${String(10 + (index % 15)).padStart(2, '0')}T09:00:00.000Z`,
    lastVerifiedAt: `${VERIFIED_DATES[index % VERIFIED_DATES.length]}T09:00:00.000Z`,
    bookmarked: seed.bookmarked ?? false,
  }
})
