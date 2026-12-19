# Automated Startup Internship Discovery — Implementation Guide (for Claude)

> **Purpose:** Complete, copy-paste-ready specification for adding automated, compliant startup internship & early-career job discovery to `internship_outreach` (FR-J6 / FR-J7 in `docs/PRD.md`).
>
> Every existing-file edit is written as an exact **FROM → TO** diff against the current codebase, and every new file includes full strict-TypeScript code matching this repo's conventions (`"type": "module"` with `.js` relative imports on the server, Express 5, Zod 4, Prisma 7, TanStack Query + Tailwind v4 on the client, zero new npm packages required).

---

## 1. Targeting Benchmark: The "5–7 Year Goldilocks Startup" Filter

We deliberately avoid **both** extremes:
- **Too old / too big:** 10–20-year-old legacy YC/tech companies (e.g., Stripe W09, Airbnb W09, Dropbox S07, Coinbase S12, DoorDash S13, or 1,000+ employee public companies).
- **Too small / too early:** 1–2-person idea-stage teams that do not have the bandwidth or structure to hire and mentor interns.

### Default Filter Rules (Configurable at Runtime)

| Dimension | Default Rule | Configurable Range | Rationale |
| --- | --- | --- | --- |
| **Startup age / YC batch** | `maxAgeYears = 6` (5–7 yr benchmark) | `1` – `10` years | In 2026, `maxAgeYears = 6` keeps companies founded/backed **2020–2026** (YC `W20`–`F26`) and drops 10–20 yr old startups. |
| **Team size (headcount)** | `minTeamSize = 5`, `maxTeamSize = 250` | `1` – `1000` | Large enough to hire interns, small enough to move fast and respond to cold outreach. If headcount is unknown on a source, allow only when batch/funding stage passes and `allowUnknownSize = true`. |
| **Funding stage** | `SEED`, `SERIES_A_PLUS`, `GROWTH` (and `PRE_SEED` only if `teamSize >= 5` or explicitly posting an intern role) | Prisma `CompanyStage` | Rejects `PUBLIC` and `IDEA`. |
| **Role level** | Internship & early-career (`intern`, `internship`, `co-op`, `new grad`, `junior`, `entry level`, `associate`, `early career`, or `experienceMinYears <= 2`) | Toggleable (`internshipsOnly`) | Automatically drops `senior`, `staff`, `principal`, `lead`, `director`, `vp`, `manager`, `head of`, `architect`, `5+ years`. |
| **Role categories** | `backend`, `frontend`, `fullstack`, `data`, `ml`, `devops`, `mobile` | `ROLE_TYPES` | Inferred automatically from title/description; skills extracted against a known tech dictionary. |

### Permitted Public Sources (Read-Only, Compliant)

Per `docs/PRD.md` §3 Non-goals, **never** scrape LinkedIn, bypass login walls (`workatastartup.com` unauthenticated cap), or bypass CAPTCHAs. Every source below uses an official public JSON feed and records a `termsNote` in `JobSource`:

1. **YC OSS Public Catalog + Official Public ATS JSON Boards (`yc-ats`)**
   - Reads YC's public directory mirror (`https://yc-oss.github.io/api/companies/hiring.json`) to find startups where `isHiring === true`, age `<= maxAgeYears` (5–7 yrs), and `team_size` is in `[5, 250]`.
   - Fetches open jobs from public, official ATS JSON APIs that companies intentionally publish for job boards:
     - **Greenhouse:** `GET https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true`
     - **Lever:** `GET https://api.lever.co/v0/postings/{slug}?mode=json`
     - **Ashby:** `GET https://api.ashbyhq.com/posting-api/job-board/{boardName}?includeCompensation=true`
   - Pairs live YC discovery with a curated, editable `STARTUP_WATCHLIST` of recently funded (5–7 yr) startups and their known ATS board tokens.
2. **Hacker News "Who is hiring?" Official Algolia API (`hn-hiring`)**
   - Queries `https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&query=Who%20is%20hiring` to get the latest monthly thread, then fetches comments via `https://hn.algolia.com/api/v1/items/{storyId}`.
   - Keeps comments that mention internship/early-career hiring and pass the 5–7 year batch/age check (dropping e.g. `(YC S12)` automatically).

---

## 2. File Change Map

### Existing Files to Modify (4 Small Surgical Edits)
1. `server/src/modules/jobs/jobs.repository.ts` — widen `ensureSource` to accept `API_ADAPTER`/`CAREERS_PAGE` + `baseUrl`/`termsNote`, and let `ensureCompany` store optional company metadata (`websiteUrl`, `websiteDomain`, `industry`, `description`, `stage`, `location`, `careersUrl`).
2. `server/src/app.ts` — pass `logger: deps.logger` into `createApiRouter`.
3. `server/src/routes/index.ts` — accept `logger: Logger` and mount `/ingestion`.
4. `client/src/pages/jobs/JobsPage.tsx` — render `<SyncStartupsCard />` right below `<ImportJobsCard />`.
5. *(Optional Prisma migration)* `server/prisma/schema.prisma` — add nullable `foundedYear`, `batch`, and `teamSize` columns to `Company` if you want to query/filter those fields directly in Postgres later. **The implementation below works both with and without this migration.**

### New Files to Create (12 Files)
- `server/src/modules/ingestion/types.ts`
- `server/src/modules/ingestion/startupFilter.ts`
- `server/src/modules/ingestion/startupFilter.test.ts`
- `server/src/modules/ingestion/watchlist.ts`
- `server/src/modules/ingestion/adapters/ats.adapter.ts`
- `server/src/modules/ingestion/adapters/hnHiring.adapter.ts`
- `server/src/modules/ingestion/registry.ts`
- `server/src/modules/ingestion/ingestion.schema.ts`
- `server/src/modules/ingestion/ingestion.service.ts`
- `server/src/modules/ingestion/ingestion.module.ts`
- `client/src/features/ingestion/api.ts`
- `client/src/features/ingestion/SyncStartupsCard.tsx`

---

## 3. Existing File Changes (Exact FROM → TO)

### 3.1 `server/src/modules/jobs/jobs.repository.ts`

Enrich `ensureCompany` so ingested startups populate `websiteUrl`, `websiteDomain`, `industry`, `description`, `stage`, `location`, and `careersUrl` (without overwriting fields a user already filled in), and widen `ensureSource` to support `API_ADAPTER` and `CAREERS_PAGE` plus `baseUrl`/`termsNote`.

**Change FROM (lines 109–127):**
```ts
    /** Finds a company of this user by normalised name, or creates it. */
    async ensureCompany(userId: string, name: string, normalizedName: string): Promise<string> {
      const existing = await db.company.findFirst({ where: { userId, normalizedName }, select: { id: true } })
      if (existing) return existing.id
      try {
        const created = await db.company.create({ data: { userId, name, normalizedName }, select: { id: true } })
        return created.id
      } catch (error) {
        // Another request created it a moment ago: use that one.
        const again = await db.company.findFirst({ where: { userId, normalizedName }, select: { id: true } })
        if (again) return again.id
        throw error
      }
    },

    async ensureSource(name: string, kind: 'MANUAL' | 'CSV'): Promise<string> {
      const source = await db.jobSource.upsert({ where: { name }, create: { name, kind }, update: {}, select: { id: true } })
      return source.id
    },
```

**Change TO:**
```ts
    /**
     * Finds a company of this user by normalised name (or websiteDomain), or creates it.
     * Optional metadata is stored on creation and only fills blank fields on existing rows.
     */
    async ensureCompany(
      userId: string,
      name: string,
      normalizedName: string,
      meta?: {
        websiteUrl?: string | null
        websiteDomain?: string | null
        industry?: string
        description?: string
        stage?: Prisma.CompanyUncheckedCreateInput['stage']
        location?: string
        careersUrl?: string | null
      },
    ): Promise<string> {
      const domain = meta?.websiteDomain ?? null
      const existing = await db.company.findFirst({
        where: {
          userId,
          OR: [{ normalizedName }, ...(domain ? [{ websiteDomain: domain }] : [])],
        },
        select: {
          id: true,
          websiteUrl: true,
          industry: true,
          description: true,
          stage: true,
          location: true,
          careersUrl: true,
        },
      })
      if (existing) {
        if (meta) {
          const patch: Prisma.CompanyUncheckedUpdateInput = {}
          if (!existing.websiteUrl && meta.websiteUrl) {
            patch.websiteUrl = meta.websiteUrl
            patch.websiteDomain = domain
          }
          if (!existing.industry && meta.industry) patch.industry = meta.industry.slice(0, 80)
          if (!existing.description && meta.description) patch.description = meta.description.slice(0, 2000)
          if (existing.stage === 'OTHER' && meta.stage && meta.stage !== 'OTHER') patch.stage = meta.stage
          if (!existing.location && meta.location) patch.location = meta.location.slice(0, 120)
          if (!existing.careersUrl && meta.careersUrl) patch.careersUrl = meta.careersUrl.slice(0, 300)
          if (Object.keys(patch).length > 0) {
            await db.company.update({ where: { id: existing.id }, data: patch })
          }
        }
        return existing.id
      }
      try {
        const created = await db.company.create({
          data: {
            userId,
            name: name.slice(0, 120),
            normalizedName,
            websiteUrl: meta?.websiteUrl?.slice(0, 300) ?? null,
            websiteDomain: domain,
            industry: (meta?.industry ?? '').slice(0, 80),
            description: (meta?.description ?? '').slice(0, 2000),
            stage: meta?.stage ?? 'OTHER',
            location: (meta?.location ?? '').slice(0, 120),
            careersUrl: meta?.careersUrl?.slice(0, 300) ?? null,
          },
          select: { id: true },
        })
        return created.id
      } catch (error) {
        // Another request created it a moment ago: use that one.
        const again = await db.company.findFirst({
          where: { userId, OR: [{ normalizedName }, ...(domain ? [{ websiteDomain: domain }] : [])] },
          select: { id: true },
        })
        if (again) return again.id
        throw error
      }
    },

    async ensureSource(
      name: string,
      kind: 'MANUAL' | 'CSV' | 'API_ADAPTER' | 'CAREERS_PAGE',
      meta?: { baseUrl?: string | null; termsNote?: string },
    ): Promise<string> {
      const source = await db.jobSource.upsert({
        where: { name },
        create: {
          name,
          kind,
          baseUrl: meta?.baseUrl ?? null,
          termsNote: meta?.termsNote ?? '',
        },
        update: {
          ...(meta?.baseUrl !== undefined ? { baseUrl: meta.baseUrl } : {}),
          ...(meta?.termsNote ? { termsNote: meta.termsNote } : {}),
        },
        select: { id: true },
      })
      return source.id
    },
```

---

### 3.2 `server/src/app.ts`

Pass `logger: deps.logger` into `createApiRouter`.

**Change FROM (lines 49–53):**
```ts
  app.use(
    '/api/v1',
    originCheck(deps.env.FRONTEND_ORIGIN),
    createApiRouter({ auth, db: deps.db, env: deps.env, extractor }),
  )
```

**Change TO:**
```ts
  app.use(
    '/api/v1',
    originCheck(deps.env.FRONTEND_ORIGIN),
    createApiRouter({ auth, db: deps.db, env: deps.env, extractor, logger: deps.logger }),
  )
```

---

### 3.3 `server/src/routes/index.ts`

Accept `logger: Logger` and mount `/ingestion`.

**Change FROM (lines 1–37):**
```ts
import { Router } from 'express'
import { healthRouter } from '../modules/health/health.routes.js'
import type { AuthModule } from '../modules/auth/auth.module.js'
import type { PrismaClient } from '../generated/prisma/client.js'
import type { Env } from '../config/env.js'
import type { ResumeExtractor } from '../integrations/gemini/resumeExtractor.js'
import { createProfileRouter } from '../modules/profile/profile.module.js'
import { createResumesRouter } from '../modules/resumes/resumes.module.js'
import { createCompaniesRouters } from '../modules/companies/companies.module.js'
import { createJobsRouters } from '../modules/jobs/jobs.module.js'

/**
 * All API routes, mounted under /api/v1 by app.ts. Add each new module here.
 */
export function createApiRouter(deps: {
  auth: AuthModule
  db: PrismaClient
  env: Env
  extractor: ResumeExtractor | null
}): Router {
  const router = Router()
  router.use('/health', healthRouter)
  router.use('/auth', deps.auth.router)
  router.use('/profile', createProfileRouter({ db: deps.db, auth: deps.auth }))
  const companies = createCompaniesRouters({ db: deps.db, auth: deps.auth })
  router.use('/companies', companies.companies)
  router.use('/contacts', companies.contacts)
  router.use('/notes', companies.notes)
  const jobs = createJobsRouters({ db: deps.db, auth: deps.auth })
  router.use('/jobs', jobs.jobs)
  router.use('/matching', jobs.matching)
  router.use(
    '/resumes',
    createResumesRouter({ db: deps.db, auth: deps.auth, uploadDir: deps.env.UPLOAD_DIR, extractor: deps.extractor }),
  )
  return router
}
```

**Change TO:**
```ts
import { Router } from 'express'
import type { Logger } from 'pino'
import { healthRouter } from '../modules/health/health.routes.js'
import type { AuthModule } from '../modules/auth/auth.module.js'
import type { PrismaClient } from '../generated/prisma/client.js'
import type { Env } from '../config/env.js'
import type { ResumeExtractor } from '../integrations/gemini/resumeExtractor.js'
import { createProfileRouter } from '../modules/profile/profile.module.js'
import { createResumesRouter } from '../modules/resumes/resumes.module.js'
import { createCompaniesRouters } from '../modules/companies/companies.module.js'
import { createJobsRouters } from '../modules/jobs/jobs.module.js'
import { createIngestionRouter } from '../modules/ingestion/ingestion.module.js'

/**
 * All API routes, mounted under /api/v1 by app.ts. Add each new module here.
 */
export function createApiRouter(deps: {
  auth: AuthModule
  db: PrismaClient
  env: Env
  extractor: ResumeExtractor | null
  logger: Logger
}): Router {
  const router = Router()
  router.use('/health', healthRouter)
  router.use('/auth', deps.auth.router)
  router.use('/profile', createProfileRouter({ db: deps.db, auth: deps.auth }))
  const companies = createCompaniesRouters({ db: deps.db, auth: deps.auth })
  router.use('/companies', companies.companies)
  router.use('/contacts', companies.contacts)
  router.use('/notes', companies.notes)
  const jobs = createJobsRouters({ db: deps.db, auth: deps.auth })
  router.use('/jobs', jobs.jobs)
  router.use('/matching', jobs.matching)
  router.use('/ingestion', createIngestionRouter({ db: deps.db, auth: deps.auth, logger: deps.logger }))
  router.use(
    '/resumes',
    createResumesRouter({ db: deps.db, auth: deps.auth, uploadDir: deps.env.UPLOAD_DIR, extractor: deps.extractor }),
  )
  return router
}
```

---

### 3.4 `client/src/pages/jobs/JobsPage.tsx`

Add `<SyncStartupsCard />` right below `<ImportJobsCard />`.

**Change FROM (lines 7–29):**
```tsx
import { useJobs } from '../../features/jobs/api'
import { ImportJobsCard } from '../../features/jobs/ImportJobsCard'
import { useSetSearchParams } from '../../features/jobs/useSetSearchParams'

export function JobsPage() {
  const [searchParams] = useSearchParams()
  const filters = parseJobFilters(searchParams)
  const setSearchParams = useSetSearchParams()
  const { data, isPending, isError, isFetching, refetch } = useJobs(filters)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
        <p className="text-sm text-text-muted">
          {data ? `${data.total} internship${data.total === 1 ? '' : 's'} match your filters` : 'Loading listings…'}
        </p>
      </header>

      <ImportJobsCard />

      <JobFilterBar filters={filters} />
```

**Change TO:**
```tsx
import { useJobs } from '../../features/jobs/api'
import { ImportJobsCard } from '../../features/jobs/ImportJobsCard'
import { SyncStartupsCard } from '../../features/ingestion/SyncStartupsCard'
import { useSetSearchParams } from '../../features/jobs/useSetSearchParams'

export function JobsPage() {
  const [searchParams] = useSearchParams()
  const filters = parseJobFilters(searchParams)
  const setSearchParams = useSetSearchParams()
  const { data, isPending, isError, isFetching, refetch } = useJobs(filters)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
        <p className="text-sm text-text-muted">
          {data ? `${data.total} internship${data.total === 1 ? '' : 's'} match your filters` : 'Loading listings…'}
        </p>
      </header>

      <SyncStartupsCard />

      <ImportJobsCard />

      <JobFilterBar filters={filters} />
```

---

### 3.5 *(Optional Prisma Migration)* `server/prisma/schema.prisma`

Not required for v1 (v1 already works with the existing `Company`, `JobSource`, `JobPosting`, and `IngestionRun` tables). If you also want structured `foundedYear`, `batch`, and `teamSize` columns on `Company` for SQL filtering later, add these 3 nullable fields inside `model Company`:

```prisma
  careersUrl     String?
  linkedinUrl    String?
  /// Optional startup metadata populated by ingestion adapters (e.g., 2023, "S24", 35).
  foundedYear    Int?
  batch          String?
  teamSize       Int?
  createdAt      DateTime     @default(now())
```

Then run `cd server && npm run db:migrate -- --name add_company_startup_meta`.

---

## 4. New Server Files (Complete Ready-to-Paste Code)

### 4.1 `server/src/modules/ingestion/types.ts`

```ts
import type { CompanyStage, EmploymentType, RemoteType } from '../../generated/prisma/client.js'

export type AdapterId = 'yc-ats' | 'hn-hiring'

export interface StartupMeta {
  name: string
  websiteUrl?: string | null
  industry?: string
  description?: string
  stage?: CompanyStage
  location?: string
  careersUrl?: string | null
  /** YC batch label if known (e.g. "S24", "W25", "Spring 2025"). */
  batch?: string | null
  /** Year founded or YC batch year (e.g. 2023). */
  foundedYear?: number | null
  /** Approximate employee count if shown by source. */
  teamSize?: number | null
}

export interface RawJobCandidate {
  externalId: string
  startup: StartupMeta
  title: string
  description: string
  location: string
  applyUrl: string
  sourceUrl: string
  employmentType?: EmploymentType
  remoteType?: RemoteType
  roleType?: string
  experienceMinYears?: number | null
  experienceMaxYears?: number | null
  stipendMin?: number | null
  stipendMax?: number | null
  currency?: string
  skills?: string[]
}

export interface IngestionFilterConfig {
  /** Keep startups founded/backed within the last N years (default: 6; benchmark: 5–7). */
  maxAgeYears: number
  /** Skip tiny 1–2 person teams unlikely to hire interns (default: 5). */
  minTeamSize: number
  /** Skip huge late-stage/enterprise companies (default: 250). */
  maxTeamSize: number
  /** Allow startups whose headcount is not published if their batch/stage qualifies. */
  allowUnknownSize: boolean
  /** If true, keep only internships; if false, also allow 0–2 yr early-career / new-grad roles. */
  internshipsOnly: boolean
  /** Reference year for deterministic testing (defaults to current calendar year). */
  referenceYear: number
}

export const DEFAULT_FILTER_CONFIG: IngestionFilterConfig = {
  maxAgeYears: 6,
  minTeamSize: 5,
  maxTeamSize: 250,
  allowUnknownSize: true,
  internshipsOnly: false,
  referenceYear: new Date().getFullYear(),
}

export interface JobAdapter {
  readonly id: AdapterId
  readonly sourceName: string
  readonly kind: 'API_ADAPTER' | 'CAREERS_PAGE'
  readonly baseUrl: string
  readonly termsNote: string
  fetchCandidates(config: IngestionFilterConfig): Promise<RawJobCandidate[]>
}

export interface AdapterRunSummary {
  adapterId: AdapterId
  sourceName: string
  runId: string | null
  status: 'SUCCEEDED' | 'FAILED'
  fetched: number
  passedStartupFilter: number
  passedRoleFilter: number
  created: number
  updated: number
  skipped: number
  errorMessage: string | null
}
```

---

### 4.2 `server/src/modules/ingestion/startupFilter.ts`

Pure functions enforcing the **5–7 year Goldilocks startup filter** and early-career role classification. Zero database or HTTP dependencies.

```ts
import type { CompanyStage, EmploymentType, RemoteType } from '../../generated/prisma/client.js'
import type { IngestionFilterConfig, RawJobCandidate, StartupMeta } from './types.js'

const BLOCKED_STAGES: ReadonlySet<CompanyStage> = new Set(['PUBLIC', 'IDEA'])

/**
 * Parses a YC batch label into a 4-digit year.
 * Handles short codes ("W24", "S23", "F25", "X25", "P25") and full labels ("Summer 2025", "Winter 2026").
 */
export function parseYcBatchYear(batch: string | null | undefined): number | null {
  if (!batch) return null
  const trimmed = batch.trim()

  const shortMatch = /^(?:YC\s+)?[WSFXP](\d{2})$/i.exec(trimmed)
  if (shortMatch) {
    const yy = Number(shortMatch[1])
    return yy >= 50 ? 1900 + yy : 2000 + yy
  }

  const fullMatch = /\b(20\d{2})\b/.exec(trimmed)
  if (fullMatch) return Number(fullMatch[1])

  return null
}

/**
 * Evaluates whether a startup sits inside the "Goldilocks" window:
 * recently funded (~5–7 years old max), not too small (hires interns), and not too big.
 */
export function evaluateStartup(
  startup: StartupMeta,
  config: IngestionFilterConfig,
): { ok: true; inferredYear: number | null } | { ok: false; reason: string } {
  const stage = startup.stage ?? 'OTHER'
  if (BLOCKED_STAGES.has(stage)) {
    return { ok: false, reason: `Stage ${stage} is outside target window.` }
  }

  const inferredYear = startup.foundedYear ?? parseYcBatchYear(startup.batch)
  if (inferredYear !== null) {
    const ageYears = config.referenceYear - inferredYear
    if (ageYears > config.maxAgeYears) {
      return { ok: false, reason: `Too old (${ageYears} yrs > max ${config.maxAgeYears} yrs; year ${inferredYear}).` }
    }
    if (ageYears < -1) {
      return { ok: false, reason: `Invalid future founding year (${inferredYear}).` }
    }
  }

  if (startup.teamSize !== null && startup.teamSize !== undefined) {
    if (startup.teamSize < config.minTeamSize) {
      return { ok: false, reason: `Team too small (${startup.teamSize} < min ${config.minTeamSize}).` }
    }
    if (startup.teamSize > config.maxTeamSize) {
      return { ok: false, reason: `Team too large (${startup.teamSize} > max ${config.maxTeamSize}).` }
    }
  } else if (!config.allowUnknownSize) {
    return { ok: false, reason: 'Team size unknown and allowUnknownSize is false.' }
  }

  // Pre-seed startups are only kept when they have enough people (>= minTeamSize) to support an intern.
  if (stage === 'PRE_SEED' && (startup.teamSize ?? 0) < config.minTeamSize) {
    return { ok: false, reason: 'Pre-seed startup below minimum team size.' }
  }

  return { ok: true, inferredYear }
}

const INTERN_TITLE_RE = /\b(intern|internship|co-?op|summer\s+20\d{2}|winter\s+20\d{2}|fall\s+20\d{2})\b/i
const EARLY_CAREER_RE = /\b(new\s*grad|entry[\s-]?level|junior|jr\.?|associate|early[\s-]?career|graduate\s+engineer|level\s*1|l1|sde\s*1|swe\s*i\b)\b/i
const SENIOR_TITLE_RE =
  /\b(senior|sr\.?|staff|principal|distinguished|lead|manager|director|vp|vice\s+president|head\s+of|chief|cto|architect|iii|iv|v\b)\b/i
const TECH_ROLE_RE =
  /\b(software|engineer|developer|swe|sde|backend|back[\s-]?end|frontend|front[\s-]?end|full[\s-]?stack|fullstack|data|ml|machine\s+learning|ai|platform|infrastructure|devops|cloud|mobile|ios|android|security|qa|test|technical\s+staff|founding\s+engineer)\b/i

/**
 * Checks whether a job candidate is a technical internship or early-career role.
 */
export function evaluateRole(
  candidate: RawJobCandidate,
  config: IngestionFilterConfig,
): { ok: true; employmentType: EmploymentType } | { ok: false; reason: string } {
  const title = candidate.title.trim()
  const combined = `${title}\n${candidate.description.slice(0, 1500)}`

  if (!TECH_ROLE_RE.test(title) && !TECH_ROLE_RE.test(candidate.roleType ?? '')) {
    return { ok: false, reason: 'Not a software/data/ML engineering role.' }
  }

  const isIntern = candidate.employmentType === 'INTERNSHIP' || INTERN_TITLE_RE.test(title)
  if (isIntern) {
    return { ok: true, employmentType: 'INTERNSHIP' }
  }

  if (config.internshipsOnly) {
    return { ok: false, reason: 'internshipsOnly is enabled and title is not an internship.' }
  }

  if (SENIOR_TITLE_RE.test(title)) {
    return { ok: false, reason: 'Senior or leadership title excluded.' }
  }

  if (candidate.experienceMinYears != null && candidate.experienceMinYears > 2) {
    return { ok: false, reason: `Requires ${candidate.experienceMinYears}+ years experience.` }
  }

  // Reject descriptions explicitly asking for 4+ years of experience.
  const expMatch = /\b([4-9]|1\d)\+?\s+years?\b/i.exec(combined)
  if (expMatch && !EARLY_CAREER_RE.test(title)) {
    return { ok: false, reason: `Description asks for ${expMatch[1]}+ years experience.` }
  }

  const isEarlyCareer =
    EARLY_CAREER_RE.test(combined) ||
    /\b(0[\s–-]+[12]\s+years?|new\s+grads?\s+(ok|welcome))\b/i.test(combined) ||
    candidate.experienceMinYears === 0 ||
    candidate.experienceMinYears === 1

  if (!isEarlyCareer) {
    return { ok: false, reason: 'No internship or early-career signal found.' }
  }

  return { ok: true, employmentType: candidate.employmentType ?? 'FULL_TIME' }
}

export function inferRoleType(title: string, description: string): string {
  const text = `${title} ${description.slice(0, 800)}`.toLowerCase()
  if (/\b(full[\s-]?stack|fullstack)\b/.test(text)) return 'fullstack'
  if (/\b(front[\s-]?end|frontend|react|ui\s+engineer)\b/.test(title.toLowerCase())) return 'frontend'
  if (/\b(back[\s-]?end|backend|api|distributed\s+systems)\b/.test(title.toLowerCase())) return 'backend'
  if (/\b(machine\s+learning|\bml\b|\bai\b|llm|nlp|computer\s+vision|research\s+engineer)\b/.test(title.toLowerCase())) return 'ml'
  if (/\b(data\s+engineer|data\s+scien|analytics)\b/.test(title.toLowerCase())) return 'data'
  if (/\b(mobile|ios|android|react\s+native|flutter|kotlin)\b/.test(title.toLowerCase())) return 'mobile'
  if (/\b(devops|sre|infrastructure|platform|cloud)\b/.test(title.toLowerCase())) return 'devops'
  if (/\b(security|infosec|appsec)\b/.test(title.toLowerCase())) return 'security'
  if (/\b(embedded|firmware|robotics|hardware)\b/.test(title.toLowerCase())) return 'embedded'
  if (/\b(qa|test|sdet)\b/.test(title.toLowerCase())) return 'testing'
  if (/\b(software|engineer|developer|member\s+of\s+technical\s+staff)\b/.test(title.toLowerCase())) return 'fullstack'
  return 'other'
}

export function inferRemoteType(location: string, description: string): RemoteType {
  const combined = `${location} ${description.slice(0, 600)}`.toLowerCase()
  if (/\bhybrid\b/.test(combined)) return 'HYBRID'
  if (/\bremote\b/.test(combined)) return 'REMOTE'
  if (/\b(on[\s-]?site|in[\s-]?person|in[\s-]?office)\b/.test(combined)) return 'ONSITE'
  return 'UNKNOWN'
}

const KNOWN_SKILLS: ReadonlyArray<[RegExp, string]> = [
  [/\breact(?:\.js|js)?\b/i, 'React'],
  [/\bnext\.?js\b/i, 'Next.js'],
  [/\btypescript\b/i, 'TypeScript'],
  [/\bjavascript\b/i, 'JavaScript'],
  [/\bnode\.?js\b/i, 'Node.js'],
  [/\bexpress(?:\.js)?\b/i, 'Express'],
  [/\bpostgres(?:ql)?\b/i, 'PostgreSQL'],
  [/\bprisma\b/i, 'Prisma'],
  [/\btailwind(?:\s*css)?\b/i, 'Tailwind CSS'],
  [/\boauth\b/i, 'OAuth'],
  [/\brest(?:ful)?\s*api/i, 'REST API'],
  [/\bgraphql\b/i, 'GraphQL'],
  [/\bpython\b/i, 'Python'],
  [/\bfastapi\b/i, 'FastAPI'],
  [/\bdjango\b/i, 'Django'],
  [/\bgolang\b|\bgo\s+developer\b/i, 'Go'],
  [/\brust\b/i, 'Rust'],
  [/\bjava\b/i, 'Java'],
  [/\bc\+\+\b/i, 'C++'],
  [/\bsql\b/i, 'SQL'],
  [/\bmongodb\b/i, 'MongoDB'],
  [/\bredis\b/i, 'Redis'],
  [/\bdocker\b/i, 'Docker'],
  [/\bkubernetes\b|\bk8s\b/i, 'Kubernetes'],
  [/\baws\b/i, 'AWS'],
  [/\bgcp\b|google\s+cloud/i, 'GCP'],
  [/\bgit\b/i, 'Git'],
  [/\bpytorch\b/i, 'PyTorch'],
  [/\bllm(?:s)?\b/i, 'LLMs'],
]

export function extractSkills(text: string): string[] {
  const found: string[] = []
  for (const [pattern, label] of KNOWN_SKILLS) {
    if (pattern.test(text)) found.push(label)
  }
  return found.slice(0, 40)
}
```

---

### 4.3 `server/src/modules/ingestion/startupFilter.test.ts`

```ts
import { describe, expect, it } from 'vitest'
import { evaluateRole, evaluateStartup, extractSkills, parseYcBatchYear } from './startupFilter.js'
import { DEFAULT_FILTER_CONFIG, type IngestionFilterConfig } from './types.js'

const config2026: IngestionFilterConfig = {
  ...DEFAULT_FILTER_CONFIG,
  maxAgeYears: 6,
  minTeamSize: 5,
  maxTeamSize: 250,
  referenceYear: 2026,
}

describe('parseYcBatchYear', () => {
  it('parses short and full YC batch labels', () => {
    expect(parseYcBatchYear('S24')).toBe(2024)
    expect(parseYcBatchYear('W21')).toBe(2021)
    expect(parseYcBatchYear('YC F25')).toBe(2025)
    expect(parseYcBatchYear('Summer 2023')).toBe(2023)
    expect(parseYcBatchYear('W09')).toBe(2009)
    expect(parseYcBatchYear(null)).toBeNull()
  })
})

describe('evaluateStartup (5-7 year Goldilocks benchmark)', () => {
  it('accepts a recently funded right-sized startup (2023, 35 people, SEED)', () => {
    const res = evaluateStartup({ name: 'SafetyKit', batch: 'S23', teamSize: 35, stage: 'SEED' }, config2026)
    expect(res.ok).toBe(true)
  })

  it('rejects a 15-year-old legacy YC company (W09)', () => {
    const res = evaluateStartup({ name: 'Stripe', batch: 'W09', teamSize: 100, stage: 'GROWTH' }, config2026)
    expect(res.ok).toBe(false)
  })

  it('rejects a 2-person team too small to hire interns', () => {
    const res = evaluateStartup({ name: 'TinyAI', batch: 'W26', teamSize: 2, stage: 'PRE_SEED' }, config2026)
    expect(res.ok).toBe(false)
  })

  it('rejects a 900-person late-stage company', () => {
    const res = evaluateStartup({ name: 'BigCorp', foundedYear: 2022, teamSize: 900, stage: 'GROWTH' }, config2026)
    expect(res.ok).toBe(false)
  })

  it('rejects PUBLIC companies regardless of age', () => {
    const res = evaluateStartup({ name: 'PublicCo', foundedYear: 2023, teamSize: 120, stage: 'PUBLIC' }, config2026)
    expect(res.ok).toBe(false)
  })
})

describe('evaluateRole', () => {
  const startup = { name: 'Reacher', batch: 'S25', teamSize: 15, stage: 'SEED' as const }

  it('accepts software engineering internships', () => {
    const res = evaluateRole(
      {
        externalId: '1',
        startup,
        title: 'Full Stack Software Engineer Intern',
        description: 'Build React, TypeScript, Node.js, and PostgreSQL features.',
        location: 'Remote',
        applyUrl: 'https://example.com/apply/1',
        sourceUrl: 'https://example.com/jobs/1',
      },
      config2026,
    )
    expect(res).toEqual({ ok: true, employmentType: 'INTERNSHIP' })
  })

  it('rejects senior / staff roles', () => {
    const res = evaluateRole(
      {
        externalId: '2',
        startup,
        title: 'Senior Staff Backend Engineer',
        description: 'New grads welcome? No, 8+ years required.',
        location: 'SF',
        applyUrl: 'https://example.com/apply/2',
        sourceUrl: 'https://example.com/jobs/2',
      },
      config2026,
    )
    expect(res.ok).toBe(false)
  })

  it('extracts stack skills cleanly', () => {
    expect(extractSkills('TypeScript, React.js, Node.js, Express, PostgreSQL, Prisma, Tailwind CSS')).toEqual([
      'React',
      'TypeScript',
      'Node.js',
      'Express',
      'PostgreSQL',
      'Prisma',
      'Tailwind CSS',
    ])
  })
})
```

---

### 4.4 `server/src/modules/ingestion/watchlist.ts`

Combines:
1. A **curated watchlist** of recently funded startups (2020–2026, Seed–Series B, right-sized) mapped to their public ATS (`greenhouse`, `lever`, or `ashby`) board slug.
2. **Live YC OSS catalog discovery** (`https://yc-oss.github.io/api/companies/hiring.json`), which filters YC companies to the 5–7 year + 5–250 team size Goldilocks window and auto-probes their public Ashby/Greenhouse/Lever boards by company slug (optional, capped per run for politeness).

```ts
import type { CompanyStage } from '../../generated/prisma/client.js'
import { evaluateStartup, parseYcBatchYear } from './startupFilter.js'
import type { IngestionFilterConfig, StartupMeta } from './types.js'

export type AtsProvider = 'greenhouse' | 'lever' | 'ashby'

export interface WatchlistEntry {
  ats: AtsProvider
  boardToken: string
  startup: StartupMeta
}

/**
 * Editable list of recently funded (<= 5-7 yr old, ~5-250 employee) startups
 * with public ATS JSON boards. Add or remove entries anytime.
 */
export const STARTUP_WATCHLIST: WatchlistEntry[] = [
  {
    ats: 'ashby',
    boardToken: 'supabase',
    startup: {
      name: 'Supabase',
      websiteUrl: 'https://supabase.com',
      industry: 'Developer Tools',
      description: 'Open-source Postgres development platform.',
      stage: 'SERIES_A_PLUS',
      batch: 'S20',
      foundedYear: 2020,
      teamSize: 120,
      location: 'Remote',
    },
  },
  {
    ats: 'ashby',
    boardToken: 'resend',
    startup: {
      name: 'Resend',
      websiteUrl: 'https://resend.com',
      industry: 'Developer Tools',
      description: 'Email API for developers.',
      stage: 'SEED',
      batch: 'W23',
      foundedYear: 2023,
      teamSize: 25,
      location: 'Remote',
    },
  },
  {
    ats: 'ashby',
    boardToken: 'posthog',
    startup: {
      name: 'PostHog',
      websiteUrl: 'https://posthog.com',
      industry: 'Developer Tools',
      description: 'Open-source product analytics, session replay, and feature flags.',
      stage: 'SERIES_A_PLUS',
      batch: 'W20',
      foundedYear: 2020,
      teamSize: 95,
      location: 'Remote',
    },
  },
  {
    ats: 'ashby',
    boardToken: 'mintlify',
    startup: {
      name: 'Mintlify',
      websiteUrl: 'https://mintlify.com',
      industry: 'Developer Tools',
      description: 'AI-native documentation platform for developer teams.',
      stage: 'SERIES_A_PLUS',
      batch: 'W22',
      foundedYear: 2022,
      teamSize: 30,
      location: 'San Francisco, CA',
    },
  },
  {
    ats: 'ashby',
    boardToken: 'linear',
    startup: {
      name: 'Linear',
      websiteUrl: 'https://linear.app',
      industry: 'Productivity',
      description: 'Issue tracking and product planning tool for software teams.',
      stage: 'SERIES_A_PLUS',
      foundedYear: 2019,
      teamSize: 90,
      location: 'Remote',
    },
  },
  {
    ats: 'greenhouse',
    boardToken: 'neondatabase',
    startup: {
      name: 'Neon',
      websiteUrl: 'https://neon.tech',
      industry: 'Developer Tools',
      description: 'Serverless PostgreSQL platform.',
      stage: 'SERIES_A_PLUS',
      foundedYear: 2021,
      teamSize: 140,
      location: 'Remote',
    },
  },
]

interface YcOssCompany {
  name?: string
  slug?: string
  website?: string
  one_liner?: string
  batch?: string
  team_size?: number | null
  isHiring?: boolean
  status?: string
  stage?: string
  industry?: string
  all_locations?: string
}

function mapYcStage(stage?: string): CompanyStage {
  const s = (stage ?? '').toLowerCase()
  if (s.includes('public')) return 'PUBLIC'
  if (s.includes('growth')) return 'GROWTH'
  if (s.includes('series')) return 'SERIES_A_PLUS'
  if (s.includes('early') || s.includes('seed')) return 'SEED'
  return 'SEED'
}

/**
 * Pulls the public community YC OSS hiring JSON feed and returns startups matching
 * the 5-7 year + 5-250 employee Goldilocks window, ready to check against Ashby/Greenhouse/Lever.
 */
export async function discoverGoldilocksYcStartups(
  config: IngestionFilterConfig,
  limit = 40,
): Promise<StartupMeta[]> {
  const res = await fetch('https://yc-oss.github.io/api/companies/hiring.json', {
    signal: AbortSignal.timeout(12_000),
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return []

  const rows = (await res.json()) as YcOssCompany[]
  const matched: StartupMeta[] = []

  for (const row of rows) {
    if (!row.name || !row.isHiring) continue
    if (row.status && row.status.toLowerCase() !== 'active') continue

    const meta: StartupMeta = {
      name: row.name,
      websiteUrl: row.website || null,
      industry: row.industry || '',
      description: row.one_liner || '',
      stage: mapYcStage(row.stage),
      location: row.all_locations || '',
      careersUrl: row.slug ? `https://www.ycombinator.com/companies/${row.slug}/jobs` : null,
      batch: row.batch || null,
      foundedYear: parseYcBatchYear(row.batch),
      teamSize: row.team_size ?? null,
    }

    if (evaluateStartup(meta, config).ok) {
      matched.push(meta)
    }
  }

  // Prefer the newest batches first (most recently funded), then mid-sized teams (15-100).
  matched.sort((a, b) => (b.foundedYear ?? 0) - (a.foundedYear ?? 0) || (b.teamSize ?? 0) - (a.teamSize ?? 0))
  return matched.slice(0, limit)
}
```

> **Note for Claude:** Keep `STARTUP_WATCHLIST` editable and verify each board token returns 200 JSON (or add recently funded India/US/remote startups you want to track).

---

### 4.5 `server/src/modules/ingestion/adapters/ats.adapter.ts`

Fetches public JSON job boards from **Greenhouse**, **Lever**, and **Ashby** for both the curated watchlist and newly discovered Goldilocks YC startups.

```ts
import { extractSkills, inferRemoteType, inferRoleType } from '../startupFilter.js'
import type { IngestionFilterConfig, JobAdapter, RawJobCandidate, StartupMeta } from '../types.js'
import { discoverGoldilocksYcStartups, STARTUP_WATCHLIST, type AtsProvider, type WatchlistEntry } from '../watchlist.js'

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8_000),
      headers: { Accept: 'application/json', 'User-Agent': 'internship-outreach-personal/1.0' },
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

interface GreenhouseResponse {
  jobs?: Array<{
    id: number
    title: string
    absolute_url: string
    location?: { name?: string }
    content?: string
  }>
}

async function fetchGreenhouse(token: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  const data = await fetchJson<GreenhouseResponse>(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`,
  )
  if (!data?.jobs) return []
  return data.jobs.map((job) => {
    const description = stripHtml(job.content ?? '').slice(0, 4000)
    const location = job.location?.name ?? startup.location ?? ''
    return {
      externalId: `gh:${token}:${job.id}`,
      startup,
      title: job.title,
      description,
      location,
      applyUrl: job.absolute_url,
      sourceUrl: job.absolute_url,
      roleType: inferRoleType(job.title, description),
      remoteType: inferRemoteType(location, description),
      skills: extractSkills(`${job.title} ${description}`),
    }
  })
}

interface LeverPosting {
  id: string
  text: string
  hostedUrl: string
  applyUrl?: string
  descriptionPlain?: string
  categories?: { location?: string; commitment?: string }
  workplaceType?: string
}

async function fetchLever(slug: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  const postings = await fetchJson<LeverPosting[]>(
    `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`,
  )
  if (!Array.isArray(postings)) return []
  return postings.map((job) => {
    const description = (job.descriptionPlain ?? '').slice(0, 4000)
    const location = job.categories?.location ?? startup.location ?? ''
    const workplace = `${job.workplaceType ?? ''} ${location}`
    return {
      externalId: `lever:${slug}:${job.id}`,
      startup,
      title: job.text,
      description,
      location,
      applyUrl: job.applyUrl ?? job.hostedUrl,
      sourceUrl: job.hostedUrl,
      roleType: inferRoleType(job.text, description),
      remoteType: inferRemoteType(workplace, description),
      skills: extractSkills(`${job.text} ${description}`),
    }
  })
}

interface AshbyResponse {
  jobs?: Array<{
    id: string
    title: string
    jobUrl: string
    applyUrl?: string
    location?: string
    isRemote?: boolean
    workplaceType?: string
    employmentType?: string
    descriptionPlain?: string
  }>
}

async function fetchAshby(boardName: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  const data = await fetchJson<AshbyResponse>(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(boardName)}?includeCompensation=true`,
  )
  if (!data?.jobs) return []
  return data.jobs.map((job) => {
    const description = (job.descriptionPlain ?? '').slice(0, 4000)
    const location = job.location ?? startup.location ?? ''
    const remoteHint = job.isRemote ? 'remote' : `${job.workplaceType ?? ''} ${location}`
    return {
      externalId: `ashby:${boardName}:${job.id}`,
      startup,
      title: job.title,
      description,
      location,
      applyUrl: job.applyUrl ?? job.jobUrl,
      sourceUrl: job.jobUrl,
      employmentType: job.employmentType === 'Intern' ? 'INTERNSHIP' : undefined,
      roleType: inferRoleType(job.title, description),
      remoteType: inferRemoteType(remoteHint, description),
      skills: extractSkills(`${job.title} ${description}`),
    }
  })
}

async function fetchForBoard(provider: AtsProvider, token: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  if (provider === 'greenhouse') return fetchGreenhouse(token, startup)
  if (provider === 'lever') return fetchLever(token, startup)
  return fetchAshby(token, startup)
}

function slugFromStartup(startup: StartupMeta): string | null {
  if (startup.websiteUrl) {
    try {
      const host = new URL(startup.websiteUrl).hostname.replace(/^www\./, '')
      const root = host.split('.')[0]
      if (root && root.length >= 2) return root.toLowerCase()
    } catch {
      // fall through to name slug
    }
  }
  const clean = startup.name.toLowerCase().replace(/[^a-z0-9]+/g, '')
  return clean.length >= 2 ? clean : null
}

/** Runs async tasks with a fixed concurrency cap to be polite to public APIs. */
async function mapConcurrent<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let index = 0
  async function worker() {
    while (index < items.length) {
      const current = index++
      results[current] = await fn(items[current])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

export function createYcAtsAdapter(options: { includeYcDiscovery?: boolean; ycDiscoveryLimit?: number } = {}): JobAdapter {
  const includeYcDiscovery = options.includeYcDiscovery ?? true
  const ycDiscoveryLimit = options.ycDiscoveryLimit ?? 30

  return {
    id: 'yc-ats',
    sourceName: 'YC + Public ATS (Ashby / Greenhouse / Lever)',
    kind: 'API_ADAPTER',
    baseUrl: 'https://yc-oss.github.io/api/companies/hiring.json',
    termsNote:
      'Uses public official JSON job-board APIs (Greenhouse, Lever, Ashby) and community YC OSS metadata. Read-only, rate-limited.',

    async fetchCandidates(config: IngestionFilterConfig): Promise<RawJobCandidate[]> {
      const entries: WatchlistEntry[] = [...STARTUP_WATCHLIST]
      const seenNames = new Set(entries.map((e) => e.startup.name.toLowerCase()))

      if (includeYcDiscovery) {
        const discovered = await discoverGoldilocksYcStartups(config, ycDiscoveryLimit)
        for (const startup of discovered) {
          if (seenNames.has(startup.name.toLowerCase())) continue
          const slug = slugFromStartup(startup)
          if (!slug) continue
          seenNames.add(startup.name.toLowerCase())
          // Ashby is the dominant ATS among 2021-2026 YC startups; check Ashby first.
          entries.push({ ats: 'ashby', boardToken: slug, startup })
        }
      }

      const batches = await mapConcurrent(entries, 5, (entry) =>
        fetchForBoard(entry.ats, entry.boardToken, entry.startup),
      )
      return batches.flat()
    },
  }
}
```

---

### 4.6 `server/src/modules/ingestion/adapters/hnHiring.adapter.ts`

Fetches the latest monthly `"Ask HN: Who is hiring?"` thread via the official Algolia HN Search API and extracts startup internship / early-career postings (automatically applying the 5–7 year YC batch check).

```ts
import { extractSkills, inferRemoteType, inferRoleType, parseYcBatchYear } from '../startupFilter.js'
import type { IngestionFilterConfig, JobAdapter, RawJobCandidate } from '../types.js'

interface AlgoliaSearchResponse {
  hits: Array<{ objectID: string; title?: string; created_at?: string }>
}

interface AlgoliaItem {
  id: number
  text?: string
  children?: AlgoliaItem[]
}

function decodeHtml(html: string): string {
  return html
    .replace(/<p>/gi, '\n')
    .replace(/<a[^>]+href="([^"]+)"[^>]*>.*?<\/a>/gi, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

function extractFirstUrl(text: string): string | null {
  const match = /https?:\/\/[^\s)>"']+/.exec(text)
  return match ? match[0].replace(/[.,;]+$/, '') : null
}

function parseHnComment(comment: AlgoliaItem): RawJobCandidate | null {
  if (!comment.text) return null
  const plain = decodeHtml(comment.text)
  const firstLine = plain.split('\n')[0]?.trim() ?? ''
  if (!firstLine.includes('|')) return null

  const parts = firstLine.split('|').map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return null

  const rawCompany = parts[0]
  const batchMatch = /\(?(YC\s+[WSFXP]\d{2})\)?/i.exec(firstLine)
  const batch = batchMatch ? batchMatch[1].toUpperCase() : null
  const companyName = rawCompany.replace(/\(?(YC\s+[WSFXP]\d{2})\)?/i, '').trim()
  if (!companyName || companyName.length > 100) return null

  const roleHint = parts.find((p) => /\b(intern|engineer|developer|full[\s-]?stack|backend|frontend|ml|ai|data)\b/i.test(p))
  if (!roleHint) return null

  const location = parts.slice(1).find((p) => p !== roleHint && !/^https?:\/\//.test(p)) ?? 'Not specified'
  const link = extractFirstUrl(plain) ?? `https://news.ycombinator.com/item?id=${comment.id}`
  const isSeedOrSeries = /\b(seed|series\s+[ab]|yc\s+[wsfxp]\d{2})\b/i.test(plain)

  return {
    externalId: `hn:${comment.id}`,
    startup: {
      name: companyName,
      description: plain.slice(0, 500),
      location,
      batch,
      foundedYear: parseYcBatchYear(batch),
      stage: /\bseries\s+[ab]/i.test(plain) ? 'SERIES_A_PLUS' : isSeedOrSeries ? 'SEED' : 'OTHER',
    },
    title: roleHint.slice(0, 150),
    description: plain.slice(0, 4000),
    location: location.slice(0, 120),
    applyUrl: link.slice(0, 300),
    sourceUrl: `https://news.ycombinator.com/item?id=${comment.id}`,
    roleType: inferRoleType(roleHint, plain),
    remoteType: inferRemoteType(firstLine, plain),
    skills: extractSkills(plain),
  }
}

export function createHnHiringAdapter(): JobAdapter {
  return {
    id: 'hn-hiring',
    sourceName: 'Hacker News Who is Hiring (Algolia API)',
    kind: 'API_ADAPTER',
    baseUrl: 'https://hn.algolia.com/api/v1/',
    termsNote: 'Uses the official public Hacker News Algolia Search API (hn.algolia.com). Read-only.',

    async fetchCandidates(_config: IngestionFilterConfig): Promise<RawJobCandidate[]> {
      const searchRes = await fetch(
        'https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&query=Who%20is%20hiring&hitsPerPage=1',
        { signal: AbortSignal.timeout(10_000) },
      )
      if (!searchRes.ok) return []

      const search = (await searchRes.json()) as AlgoliaSearchResponse
      const latest = search.hits[0]
      if (!latest?.objectID) return []

      const itemRes = await fetch(`https://hn.algolia.com/api/v1/items/${latest.objectID}`, {
        signal: AbortSignal.timeout(15_000),
      })
      if (!itemRes.ok) return []

      const thread = (await itemRes.json()) as AlgoliaItem
      const candidates: RawJobCandidate[] = []
      for (const comment of thread.children ?? []) {
        const parsed = parseHnComment(comment)
        if (parsed) candidates.push(parsed)
      }
      return candidates
    },
  }
}
```

---

### 4.7 `server/src/modules/ingestion/ingestion.schema.ts`

```ts
import { z } from 'zod'

export const ADAPTER_IDS = ['yc-ats', 'hn-hiring'] as const

export const runIngestionSchema = z
  .object({
    adapters: z.array(z.enum(ADAPTER_IDS)).min(1).default(['yc-ats', 'hn-hiring']),
    dryRun: z.boolean().default(false),
    maxAgeYears: z.number().int().min(1).max(10).default(6),
    minTeamSize: z.number().int().min(1).max(500).default(5),
    maxTeamSize: z.number().int().min(5).max(1000).default(250),
    allowUnknownSize: z.boolean().default(true),
    internshipsOnly: z.boolean().default(false),
  })
  .refine((v) => v.maxTeamSize >= v.minTeamSize, {
    path: ['maxTeamSize'],
    message: 'Maximum team size must be >= minimum team size.',
  })

export const listRunsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(15),
})

export type RunIngestionInput = z.infer<typeof runIngestionSchema>
```

---

### 4.8 `server/src/modules/ingestion/ingestion.service.ts`

Coordinates adapters, applies `evaluateStartup` + `evaluateRole`, records `IngestionRun` rows in PostgreSQL, and upserts deduplicated `Company` + `JobPosting` rows using the existing `JobsRepository` and `normalizeDedupeKey`.

```ts
import type { Logger } from 'pino'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { normalizeCompanyName, websiteDomainOf } from '../companies/normalize.js'
import { normalizeDedupeKey } from '../jobs/dedupe.js'
import type { JobsRepository } from '../jobs/jobs.repository.js'
import { createAtsAdapterOrDefault } from './registry.js'
import { evaluateRole, evaluateStartup, extractSkills, inferRemoteType, inferRoleType } from './startupFilter.js'
import type { RunIngestionInput } from './ingestion.schema.js'
import {
  DEFAULT_FILTER_CONFIG,
  type AdapterId,
  type AdapterRunSummary,
  type IngestionFilterConfig,
  type JobAdapter,
} from './types.js'

export function createIngestionService(deps: {
  db: PrismaClient
  jobsRepo: JobsRepository
  logger: Logger
  adapters?: Record<AdapterId, JobAdapter>
}) {
  const { db, jobsRepo, logger } = deps
  const adapters = deps.adapters ?? createAtsAdapterOrDefault()

  return {
    listSources() {
      return db.jobSource.findMany({ orderBy: { createdAt: 'desc' } })
    },

    listRuns(limit: number) {
      return db.ingestionRun.findMany({
        take: limit,
        orderBy: { startedAt: 'desc' },
        include: { source: { select: { id: true, name: true, kind: true } } },
      })
    },

    async run(userId: string, input: RunIngestionInput): Promise<{ dryRun: boolean; results: AdapterRunSummary[] }> {
      const config: IngestionFilterConfig = {
        ...DEFAULT_FILTER_CONFIG,
        maxAgeYears: input.maxAgeYears,
        minTeamSize: input.minTeamSize,
        maxTeamSize: input.maxTeamSize,
        allowUnknownSize: input.allowUnknownSize,
        internshipsOnly: input.internshipsOnly,
        referenceYear: new Date().getFullYear(),
      }

      const results: AdapterRunSummary[] = []

      for (const adapterId of input.adapters) {
        const adapter = adapters[adapterId]
        const summary: AdapterRunSummary = {
          adapterId,
          sourceName: adapter.sourceName,
          runId: null,
          status: 'SUCCEEDED',
          fetched: 0,
          passedStartupFilter: 0,
          passedRoleFilter: 0,
          created: 0,
          updated: 0,
          skipped: 0,
          errorMessage: null,
        }

        let sourceId: string | null = null
        let runId: string | null = null

        if (!input.dryRun) {
          sourceId = await jobsRepo.ensureSource(adapter.sourceName, adapter.kind, {
            baseUrl: adapter.baseUrl,
            termsNote: adapter.termsNote,
          })
          const runRow = await db.ingestionRun.create({
            data: { sourceId, status: 'RUNNING' },
            select: { id: true },
          })
          runId = runRow.id
          summary.runId = runId
        }

        try {
          const candidates = await adapter.fetchCandidates(config)
          summary.fetched = candidates.length

          const accepted = []
          for (const candidate of candidates) {
            if (!evaluateStartup(candidate.startup, config).ok) continue
            summary.passedStartupFilter++

            const roleEval = evaluateRole(candidate, config)
            if (!roleEval.ok) continue
            summary.passedRoleFilter++

            const dedupeKey = normalizeDedupeKey({
              companyName: candidate.startup.name,
              title: candidate.title,
              location: candidate.location,
              applyUrl: candidate.applyUrl,
            })
            accepted.push({ candidate, employmentType: roleEval.employmentType, dedupeKey })
          }

          const existingKeys = new Set(
            (await jobsRepo.findByDedupeKeys(userId, [...new Set(accepted.map((a) => a.dedupeKey))])).map(
              (r) => r.dedupeKey,
            ),
          )
          const seenInRun = new Set<string>()

          for (const item of accepted) {
            const alreadyExists = existingKeys.has(item.dedupeKey) || seenInRun.has(item.dedupeKey)
            seenInRun.add(item.dedupeKey)

            if (input.dryRun) {
              if (alreadyExists) summary.updated++
              else summary.created++
              continue
            }

            try {
              const { startup } = item.candidate
              const batchNote = [
                startup.batch ? `YC ${startup.batch}` : startup.foundedYear ? `Founded ${startup.foundedYear}` : '',
                startup.teamSize ? `~${startup.teamSize} employees` : '',
              ]
                .filter(Boolean)
                .join(' · ')
              const fullDescription = [batchNote, startup.description ?? ''].filter(Boolean).join(' — ')

              const companyId = await jobsRepo.ensureCompany(
                userId,
                startup.name,
                normalizeCompanyName(startup.name),
                {
                  websiteUrl: startup.websiteUrl ?? null,
                  websiteDomain: websiteDomainOf(startup.websiteUrl),
                  industry: startup.industry ?? '',
                  description: fullDescription,
                  stage: startup.stage ?? 'SEED',
                  location: startup.location ?? item.candidate.location,
                  careersUrl: startup.careersUrl ?? null,
                },
              )

              const skills =
                item.candidate.skills && item.candidate.skills.length > 0
                  ? item.candidate.skills
                  : extractSkills(`${item.candidate.title} ${item.candidate.description}`)

              const fields = {
                companyId,
                sourceId,
                externalId: item.candidate.externalId.slice(0, 120),
                dedupeKey: item.dedupeKey,
                title: item.candidate.title.slice(0, 160),
                description: item.candidate.description.slice(0, 4000),
                roleType: item.candidate.roleType ?? inferRoleType(item.candidate.title, item.candidate.description),
                employmentType: item.employmentType,
                remoteType: item.candidate.remoteType ?? inferRemoteType(item.candidate.location, item.candidate.description),
                location: item.candidate.location.slice(0, 120),
                experienceMinYears: item.candidate.experienceMinYears ?? null,
                experienceMaxYears: item.candidate.experienceMaxYears ?? null,
                stipendMin: item.candidate.stipendMin ?? null,
                stipendMax: item.candidate.stipendMax ?? null,
                currency: (item.candidate.currency ?? 'USD').slice(0, 3).toUpperCase(),
                applyUrl: item.candidate.applyUrl.slice(0, 300),
                sourceUrl: item.candidate.sourceUrl.slice(0, 300),
                lastVerifiedAt: new Date(),
              }

              const current = await jobsRepo.findDuplicate(userId, item.dedupeKey)
              if (current) {
                await jobsRepo.update(current.id, fields, skills)
                summary.updated++
              } else {
                await jobsRepo.create(userId, fields, skills)
                summary.created++
              }
            } catch (err) {
              summary.skipped++
              logger.warn({ err, externalId: item.candidate.externalId }, 'ingestion row skipped')
            }
          }

          if (runId && sourceId) {
            await db.$transaction([
              db.ingestionRun.update({
                where: { id: runId },
                data: {
                  status: 'SUCCEEDED',
                  finishedAt: new Date(),
                  fetchedCount: summary.fetched,
                  createdCount: summary.created,
                  updatedCount: summary.updated,
                },
              }),
              db.jobSource.update({ where: { id: sourceId }, data: { lastRunAt: new Date() } }),
            ])
          }
        } catch (err) {
          summary.status = 'FAILED'
          summary.errorMessage = err instanceof Error ? err.message : 'Adapter failed unexpectedly.'
          logger.error({ err, adapterId }, 'ingestion adapter failed')
          if (runId) {
            await db.ingestionRun.update({
              where: { id: runId },
              data: { status: 'FAILED', finishedAt: new Date(), errorMessage: summary.errorMessage.slice(0, 500) },
            })
          }
        }

        results.push(summary)
      }

      return { dryRun: input.dryRun, results }
    },
  }
}
```

> **Small helper file** `server/src/modules/ingestion/registry.ts` (keeps `ingestion.service.ts` clean and easy to mock in tests):
```ts
import { createYcAtsAdapter } from './adapters/ats.adapter.js'
import { createHnHiringAdapter } from './adapters/hnHiring.adapter.js'
import type { AdapterId, JobAdapter } from './types.js'

export function createAtsAdapterOrDefault(): Record<AdapterId, JobAdapter> {
  return {
    'yc-ats': createYcAtsAdapter(),
    'hn-hiring': createHnHiringAdapter(),
  }
}
```

---

### 4.9 `server/src/modules/ingestion/ingestion.module.ts`

```ts
import { Router } from 'express'
import type { Logger } from 'pino'
import type { PrismaClient } from '../../generated/prisma/client.js'
import { validate } from '../../middleware/validate.js'
import { sendData } from '../../utils/http.js'
import type { AuthModule } from '../auth/auth.module.js'
import { createJobsRepository } from '../jobs/jobs.repository.js'
import { listRunsQuerySchema, runIngestionSchema, type RunIngestionInput } from './ingestion.schema.js'
import { createIngestionService } from './ingestion.service.js'

export function createIngestionRouter(deps: { db: PrismaClient; auth: AuthModule; logger: Logger }): Router {
  const jobsRepo = createJobsRepository(deps.db)
  const service = createIngestionService({ db: deps.db, jobsRepo, logger: deps.logger })

  const router = Router()
  router.use(deps.auth.requireAuth)

  router.get('/sources', async (_req, res) => {
    sendData(res, await service.listSources())
  })

  router.get('/runs', validate({ query: listRunsQuerySchema }), async (_req, res) => {
    const { limit } = res.locals.validatedQuery as { limit: number }
    sendData(res, await service.listRuns(limit))
  })

  router.post('/run', validate({ body: runIngestionSchema }), async (req, res) => {
    sendData(res, await service.run(req.user!.id, req.body as RunIngestionInput))
  })

  return router
}
```

---

## 5. New Client Files (Complete Ready-to-Paste Code)

### 5.1 `client/src/features/ingestion/api.ts`

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '../../lib/api'
import { jobKeys } from '../jobs/api'

export type AdapterId = 'yc-ats' | 'hn-hiring'

export interface RunIngestionPayload {
  adapters: AdapterId[]
  dryRun: boolean
  maxAgeYears: number
  minTeamSize: number
  maxTeamSize: number
  allowUnknownSize: boolean
  internshipsOnly: boolean
}

export interface AdapterRunSummary {
  adapterId: AdapterId
  sourceName: string
  runId: string | null
  status: 'SUCCEEDED' | 'FAILED'
  fetched: number
  passedStartupFilter: number
  passedRoleFilter: number
  created: number
  updated: number
  skipped: number
  errorMessage: string | null
}

export interface RunIngestionResponse {
  dryRun: boolean
  results: AdapterRunSummary[]
}

export interface IngestionRunItem {
  id: string
  startedAt: string
  finishedAt: string | null
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED'
  fetchedCount: number
  createdCount: number
  updatedCount: number
  errorMessage: string | null
  source: { id: string; name: string; kind: string }
}

export const ingestionKeys = {
  runs: ['ingestion', 'runs'] as const,
}

export function useIngestionRuns(limit = 5) {
  return useQuery({
    queryKey: [...ingestionKeys.runs, limit],
    queryFn: () => apiRequest<IngestionRunItem[]>(`/api/v1/ingestion/runs?limit=${limit}`),
  })
}

export function useRunIngestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: RunIngestionPayload) =>
      apiRequest<RunIngestionResponse>('/api/v1/ingestion/run', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      if (!data.dryRun) {
        void queryClient.invalidateQueries({ queryKey: jobKeys.all })
        void queryClient.invalidateQueries({ queryKey: ['companies'] })
        void queryClient.invalidateQueries({ queryKey: ingestionKeys.runs })
      }
    },
  })
}
```

---

### 5.2 `client/src/features/ingestion/SyncStartupsCard.tsx`

```tsx
import { useState } from 'react'
import { ApiError } from '../../lib/api'
import { Badge, Button, Card, CardBody, Input, Select } from '../../components/ui'
import { useIngestionRuns, useRunIngestion, type AdapterId, type RunIngestionResponse } from './api'

type SourceChoice = 'all' | AdapterId

export function SyncStartupsCard() {
  const [source, setSource] = useState<SourceChoice>('all')
  const [maxAgeYears, setMaxAgeYears] = useState(6)
  const [minTeamSize, setMinTeamSize] = useState(5)
  const [maxTeamSize, setMaxTeamSize] = useState(250)
  const [internshipsOnly, setInternshipsOnly] = useState(false)
  const [lastResult, setLastResult] = useState<RunIngestionResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runMutation = useRunIngestion()
  const runsQuery = useIngestionRuns(3)

  async function trigger(dryRun: boolean) {
    setError(null)
    const adapters: AdapterId[] = source === 'all' ? ['yc-ats', 'hn-hiring'] : [source]
    try {
      const res = await runMutation.mutateAsync({
        adapters,
        dryRun,
        maxAgeYears,
        minTeamSize,
        maxTeamSize,
        allowUnknownSize: true,
        internshipsOnly,
      })
      setLastResult(res)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Startup sync failed. Please try again.')
    }
  }

  return (
    <Card>
      <CardBody className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Auto-discover recently funded startups (5–7 yr benchmark)</p>
            <p className="text-xs text-text-muted">
              Pulls public YC/ATS boards (Ashby, Greenhouse, Lever) &amp; HN Who is Hiring. Skips 10+ yr legacy giants and 1–2 person teams.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={runMutation.isPending}
              onClick={() => void trigger(true)}
            >
              Dry run
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={runMutation.isPending}
              onClick={() => void trigger(false)}
            >
              {runMutation.isPending ? 'Syncing…' : 'Sync startups'}
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Source
            <Select value={source} onChange={(e) => setSource(e.target.value as SourceChoice)}>
              <option value="all">All (YC+ATS &amp; HN)</option>
              <option value="yc-ats">YC + Public ATS only</option>
              <option value="hn-hiring">HN Who is Hiring only</option>
            </Select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Max startup age (yrs)
            <Input
              type="number"
              min={1}
              max={10}
              value={maxAgeYears}
              onChange={(e) => setMaxAgeYears(Number(e.target.value) || 6)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Min team size
            <Input
              type="number"
              min={1}
              max={500}
              value={minTeamSize}
              onChange={(e) => setMinTeamSize(Number(e.target.value) || 5)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-muted">
            Max team size
            <Input
              type="number"
              min={5}
              max={1000}
              value={maxTeamSize}
              onChange={(e) => setMaxTeamSize(Number(e.target.value) || 250)}
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-xs text-text-muted">
            <input
              type="checkbox"
              checked={internshipsOnly}
              onChange={(e) => setInternshipsOnly(e.target.checked)}
            />
            Internships only
          </label>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        {lastResult ? (
          <div role="status" className="flex flex-col gap-1 text-sm">
            <p className="font-medium">
              {lastResult.dryRun ? 'Dry run preview (nothing saved):' : 'Sync complete:'}
            </p>
            <ul className="flex flex-col gap-1 text-xs text-text-muted">
              {lastResult.results.map((item) => (
                <li key={item.adapterId} className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.status === 'SUCCEEDED' ? 'success' : 'danger'}>{item.status}</Badge>
                  <span className="font-medium text-text">{item.sourceName}</span>
                  <span>
                    {item.fetched} fetched → {item.passedStartupFilter} passed age/size → {item.passedRoleFilter} matched
                    ({item.created} new, {item.updated} updated)
                  </span>
                  {item.errorMessage ? <span className="text-danger">{item.errorMessage}</span> : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {runsQuery.data && runsQuery.data.length > 0 ? (
          <div className="border-t border-border pt-2 text-xs text-text-muted">
            Recent runs:{' '}
            {runsQuery.data
              .map((r) => `${r.source.name} (${r.createdCount} new / ${r.updatedCount} upd)`)
              .join(' · ')}
          </div>
        ) : null}
      </CardBody>
    </Card>
  )
}
```

---

## 6. Step-by-Step Checklist for Claude

1. **Apply the 4 existing-file edits** in Section 3 (`jobs.repository.ts`, `app.ts`, `routes/index.ts`, `JobsPage.tsx`).
2. **Create the 12 new files** in Sections 4 and 5 (`types.ts`, `startupFilter.ts`, `startupFilter.test.ts`, `watchlist.ts`, `adapters/ats.adapter.ts`, `adapters/hnHiring.adapter.ts`, `registry.ts`, `ingestion.schema.ts`, `ingestion.service.ts`, `ingestion.module.ts`, `client/src/features/ingestion/api.ts`, and `client/src/features/ingestion/SyncStartupsCard.tsx`).
3. **Verify watchlist ATS board tokens** in `server/src/modules/ingestion/watchlist.ts` (update any changed slugs such as `linear` or `neondatabase`, and add your favorite recently funded India/US/remote startups).
4. **Run server checks:**
   ```bash
   cd server
   npm run typecheck
   npm run lint
   npm test
   ```
5. **Run client checks:**
   ```bash
   cd client
   npm run build
   npx oxlint
   ```
6. **Test end-to-end (Dry Run first):**
   - Start both servers (`cd server && npm run dev` and `cd client && npm run dev`).
   - Open `/jobs`, leave defaults (`Max startup age = 6`, `Min team size = 5`, `Max team size = 250`), and click **Dry run** first to inspect how many jobs pass the 5–7 year Goldilocks filter before writing to Postgres.
   - Click **Sync startups** to save them, then verify duplicate re-runs increment `updated` instead of creating duplicate rows.
7. **Later (Scheduled Automation):**
   - Once manual sync is verified, add a lightweight scheduled trigger (e.g., daily cron or GitHub Action calling a dedicated CLI script `server/src/scripts/syncStartups.ts` that calls `createIngestionService(...).run(ownerUserId, ...)` directly against `DATABASE_URL`) without changing any adapter or filter logic.
