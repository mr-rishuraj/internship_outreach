# Project Stages

Status: Proposed. This file sets the order of work. It replaces the milestone order in `ROADMAP.md`; the M-numbers there map to the sessions below in the "Mapping" table.

Rules for every session:
1. Start with the concept explanation for that session, then the plan (files, functions, tests). You confirm before code is written.
2. End with a **Session Report** (template at the bottom), appended to `docs/PROGRESS.md`.
3. A session is "successful" only when its done-criteria pass. If they do not, the report says so and the next session starts by fixing them.

---

## Overview

| Stage | Name | Focus | Sessions |
|---|---|---|---|
| 1 | Frontend | Layout, design system, all pages with placeholder data | 1.1 – 1.4 |
| 2 | Backend A: Content | Auth, profile, resumes, companies, jobs, matching | 2.1 – 2.5 |
| 3 | Backend B: Applying | Gmail connection, AI drafts, templates, sending, LinkedIn DM drafts | 3.1 – 3.4 |
| 4 | Backend C: Tracking | Message history, reply sync, pipeline, dashboard | 4.1 – 4.3 |
| 5 | Testing and Deployment | Tests, security review, production deploy | 5.1 – 5.3 |

Frontend is built first with placeholder data in one clearly marked file (`client/src/mock/`). Each backend stage then replaces the placeholders for its own screens with real API calls, so the UI is never left on mock data after its stage ends.

---

## Stage 1 — Frontend

**Goal:** a complete, good-looking, navigable app. Every page exists, every layout and component is in place, and the UI runs with realistic fake data. No backend.

**Concepts to learn across the stage:** Vite and the build pipeline, React components and props, TypeScript types for UI data, routing, Tailwind and design tokens, forms with React Hook Form and Zod, TanStack Query on fixture data (the query hooks are written now so Stage 2 only changes their implementation).

### Session 1.1 — Project scaffold and design system
- **Concepts:** Vite project structure, TypeScript strict mode, ESLint/Prettier, Tailwind configuration, CSS variables for light/dark theming.
- **Build:** `client/` scaffold; Tailwind with design tokens (colours, spacing, radius, type scale, both themes); base UI primitives: Button, Input, Textarea, Select, Card, Badge, Dialog, Tooltip, EmptyState, Skeleton.
- **Done when:** `npm run dev` and `npm run build` pass with strict TypeScript; a `/design` dev-only page shows every primitive in light and dark mode.
- **Your part:** Badge variant mapping for the ten pipeline statuses (colours chosen by you, reviewed by me).

### Session 1.2 — Application shell and routing
- **Concepts:** React Router (nested routes, layouts, `<Outlet />`), layout composition, responsive design breakpoints, keyboard focus management.
- **Build:** app shell (collapsible sidebar, top bar with search field and theme toggle, mobile drawer); routes for every PRD page: Login, Dashboard, Jobs, Job detail, Companies, Company detail, Pipeline (board + table), Outreach (drafts + timeline), Resumes, Profile, Settings, 404. Theme provider with `useTheme` (persists choice, respects OS setting). `/` keyboard shortcut to focus search.
- **Done when:** every route renders; sidebar collapses; mobile drawer works at 360 px; theme persists after reload; no console errors.
- **Your part:** the `useTheme` hook.

### Session 1.3 — Core pages with placeholder data
- **Concepts:** data shapes as TypeScript types, derived UI state, lists and filters, TanStack Query hooks returning fixture data, controlled inputs and URL search params for filters.
- **Build:**
  - `client/src/mock/` — typed fixtures (≈20 companies, 40 jobs, 2 resumes, 15 pipeline entries, 10 drafts, 20 messages). Clearly marked as temporary.
  - `features/*/api.ts` — query hooks (`useJobs`, `useCompany`…) returning fixtures with a fake delay, so loading and empty states are real.
  - Jobs page: filter bar (location, remote, stipend, role type, skills), job cards, bookmark toggle, pagination control.
  - Job detail: score panel placeholder, skills, apply link, "Add to pipeline".
  - Companies page and company detail: list, contacts, notes list.
- **Done when:** filters update the URL and the list; empty and loading states exist for each list; bookmark toggles in the UI.
- **Your part:** the filter-to-URL-params function with a unit test.

### Session 1.4 — Outreach, pipeline, dashboard, resumes, profile, settings UI
- **Concepts:** drag and drop with native events and a keyboard alternative, forms with React Hook Form + Zod (field arrays for projects), dialogs and focus trapping, charts as simple CSS bars.
- **Build:**
  - Pipeline: Kanban board (ten columns, card drag with keyboard "move" menu), table view with sort and filter.
  - Outreach: draft editor (subject, body, style picker, "Regenerate" button that is disabled for now), confirm-send dialog, message timeline.
  - Dashboard: counts, funnel bars, weekly sent bars, follow-ups due, upcoming interviews, activity feed.
  - Resumes: upload dropzone (UI only), version list, primary badge, section editor form.
  - Profile and Settings: forms with validation; Gmail connection card showing a "Connect" button (non-functional).
- **Done when:** a fixture card can be moved across all ten statuses by mouse and keyboard; every form validates with Zod messages; dashboard renders from fixtures; `npm run build` passes.
- **Your part:** the Zod schema for the Profile form and its error messages.

**Stage 1 complete when:** all PRD pages exist with fixtures, the design system is used everywhere (no ad-hoc colours), both themes look right, and you have reviewed the UI on desktop and a phone-width viewport.

**Stage 1 code to read when you finish:**
`client/src/app/` (router, providers), `client/src/components/ui/` (primitives), `client/src/features/*/api.ts` (the hooks Stage 2 will replace), `client/src/mock/` (fixtures to delete later), `client/tailwind.config.*` and the token CSS file.

---

## Stage 2 — Backend A: Content

**Goal:** the server, Google sign-in, and real data for everything Stage 1 showed as content: profile, resumes, companies, contacts, jobs, bookmarks, and matching scores. Gmail and AI drafts come in Stage 3.

### Session 2.1 — Server foundation
- **Concepts:** Node event loop and async errors, Express middleware order, env validation with Zod, structured logging, PostgreSQL and Prisma setup, migrations.
- **Build:** `server/` scaffold; config (fail fast on bad env); `requestId`, `errorHandler`, `AppError` classes, `validate` middleware; `GET /api/v1/health`; Prisma with the first migration; Vite proxy `/api` → server in development.
- **Done when:** health endpoint returns the envelope; a bad env value stops startup with a clear message; an error thrown in a route returns the error envelope with no stack trace.
- **Your part:** a test for `errorHandler` and the `ConflictError` class.

### Session 2.2 — Authentication
- **Concepts:** OAuth 2.0 vs OpenID Connect, Authorization Code flow, `state`, PKCE, ID token verification, server sessions, cookie attributes.
- **Build:** `User`, `Session` tables; `/auth/google/login`, `/callback`, `/me`, `/logout`; `requireAuth`, `originCheck`; allow-list of my email; frontend login page and route guard connected to `/auth/me`.
- **Done when:** sign-in works locally; a non-allow-listed email gets 403; logout invalidates the session; route guard redirects to `/login`.
- **Your part:** the Google Cloud OAuth client (I guide each click); `findSessionByToken` with the hashing logic, reviewed by me.
- **Needs from you:** Google OAuth client ID and secret in your local `.env` (never pasted in chat).

### Session 2.3 — Profile and resumes
- **Concepts:** `multipart/form-data`, file validation by magic bytes, object storage and signed URLs, PDF text extraction limits, calling an LLM from the backend with a schema-validated output, transactions (primary swap).
- **Build:** `Profile`, `Skill`, `SkillAlias`, `ProfileSkill`, `Resume` and its child tables; skill seed file; `/profile`, `/skills`, `/resumes` endpoints; PDF upload to Supabase Storage; Gemini extraction (prompt v1 with Zod schema); resume editor wired to the API; Profile page wired.
- **Done when:** a real text PDF is parsed within ~15 s; a fake PDF is rejected; edits persist; only one resume is primary (tested under two concurrent requests).
- **Your part:** the primary-swap transaction and its test.
- **Needs from you:** Gemini API key (in `.env`), Supabase project and storage bucket (decide between Supabase and local-disk storage for development).

### Session 2.4 — Companies and contacts
- **Concepts:** normalisation, unique constraints, duplicate detection, cursor pagination, query filters, `EXPLAIN` basics.
- **Build:** `Company`, `Contact`, `Note` tables and endpoints; duplicate check on domain and normalised name (409 with existing ID); Companies and Company detail pages wired to the API.
- **Done when:** creating a duplicate company returns 409; contacts can be marked primary (only one per company); pages show real data.
- **Your part:** `normalizeCompanyName` with unit tests ("Acme Inc." vs "Acme").

### Session 2.5 — Jobs, bookmarks, CSV import, matching
- **Concepts:** shared job catalogue vs per-user state, dedupe keys, CSV parsing and per-row validation, weighted scoring as a pure function, caching computed results with an algorithm version.
- **Build:** `JobSource`, `JobPosting`, `JobSkill`, `Bookmark`, `MatchResult`, `IngestionRun` (table only); job search endpoint with all filters; job CRUD; CSV import with dry-run; bookmarks; `score()` v1 (skills, role, experience, location); match and recommendations endpoints; Jobs pages and score panel wired.
- **Done when:** 500 jobs filter in under 500 ms server time; importing the same CSV twice creates no duplicates; every score is explainable from its breakdown; scorer has unit tests.
- **Your part:** `normalizeDedupeKey` and the experience-fit function, both with tests; the 10-job hand-labelled check.

**Stage 2 complete when:** every content screen in Stage 1 shows real data from the API, and the mock folder is no longer imported by any feature.

**Stage 2 code to read when you finish:**
`server/src/app.ts`, `server/src/middleware/` (auth, validate, errors), `server/src/modules/auth/`, `server/src/modules/resumes/` (extraction service and prompt), `server/src/modules/jobs/` and `companies/` (services vs repositories), `server/src/modules/matching/` (the pure scorer), `server/prisma/schema.prisma`.

---

## Stage 3 — Backend B: Applying (custom mails and drafts)

**Goal:** generate personalised email and LinkedIn DM drafts, edit them, and send emails from my Gmail after confirmation.

### Session 3.1 — Gmail connection
- **Concepts:** incremental consent, refresh tokens and their lifetime (verify current Google rules), AES-256-GCM encryption, revocation.
- **Build:** `GoogleAccount` table; `/integrations/google/gmail/connect`, `/callback`, `/status`, `DELETE`; encrypted token storage; `MailSender` interface with a Gmail implementation; Settings page connection card wired.
- **Done when:** connecting stores an encrypted token; no token appears in any response or log; disconnect revokes at Google.
- **Your part:** the AES-GCM encrypt/decrypt helpers and a tamper-detection test.

### Session 3.2 — Templates and AI draft generation
- **Concepts:** prompt design (only the facts given, no invented claims), versioned prompts, JSON output with Zod validation, retry-with-error, storing input snapshots for reproducibility, rate limiting.
- **Build:** `EmailTemplate` and `OutreachDraft` tables; templates CRUD with placeholder allow-list; `/outreach/drafts/generate` with prompt `outreach-v1`; draft list/edit/discard endpoints; Outreach page editor wired (Regenerate enabled).
- **Done when:** a generated draft uses only facts from the input snapshot (checked by hand on 3 drafts); regenerate stores a new draft and keeps the old one; a malformed model response is retried once and then reported cleanly.
- **Your part:** the placeholder-filling function with tests (missing placeholder → error, not blank text).

### Session 3.3 — Sending email
- **Concepts:** RFC 2822 message format, base64url, Gmail `messages.send`, idempotency, the `DRAFT → SENDING → SENT` state machine, "at least once" delivery.
- **Build:** `POST /outreach/drafts/:id/send` with confirm flag; conditional status update; `buildRawEmail`; `OutreachMessage` table; pipeline status update on send; `SEND_FAILED` path with `/resolve`; confirm dialog wired.
- **Done when:** the email arrives in my Gmail Sent folder with correct subject and body; two concurrent send calls send once; a simulated network failure leaves the draft in `SEND_FAILED` with a clear message.
- **Your part:** `buildRawEmail` and its test.

### Session 3.4 — LinkedIn DM drafts and company timeline
- **Concepts:** channel as a data attribute (same draft model for email and DM), manual-action workflows, timeline queries.
- **Build:** LinkedIn channel in draft generation; "Open profile" and "Mark as sent" actions; `/outreach/messages` timeline per company and contact; timeline shown on Company detail.
- **Done when:** a DM draft can be copied, the profile opens in a new tab, and "Mark as sent" appears in the company timeline.

**Stage 3 complete when:** I can generate a draft for a contact, edit it, send it, and see it on the company timeline, and the LinkedIn path works without automation.

**Stage 3 code to read when you finish:**
`server/src/integrations/google/` (OAuth, token store, Gmail client), `server/src/integrations/gemini/` and `modules/outreach/prompts/`, `modules/outreach/` (send service and state machine), `server/src/utils/crypto.ts`, `client/src/features/outreach/`.

---

## Stage 4 — Backend C: Tracking

**Goal:** everything sent and received is visible and tracked; the pipeline and dashboard reflect reality.

### Session 4.1 — Reply sync and message history
- **Concepts:** Gmail threads vs messages, deduplication by message ID, reading headers and parts from Gmail payloads, when to use a read-only scope.
- **Build:** `/outreach/messages/sync` (last 30 days of outbound threads); manual reply logging form; replies promote pipeline status to REPLIED. (If `gmail.readonly` is not approved, only the manual form is built and the report says so.)
- **Done when:** a real reply appears once in the timeline after two syncs; the pipeline card moves to REPLIED.
- **Your part:** the function that extracts a plain-text body from a Gmail payload (multipart handling) with tests.

### Session 4.2 — Pipeline (CRM)
- **Concepts:** state machines, transition rules in the service layer, append-only history, optimistic updates in TanStack Query with rollback.
- **Build:** `PipelineEntry`, `PipelineStatusChange`; board, table, move, patch, history endpoints (transaction per change); follow-up dates; Kanban and table wired to API with optimistic moves.
- **Done when:** a move writes one history row and survives reload; a follow-up dated yesterday is "due"; a failed move rolls the card back visibly.
- **Your part:** the transition-rule function with unit tests (you pick one restrictive rule).

### Session 4.3 — Dashboard and activity
- **Concepts:** aggregate SQL (`COUNT`, `GROUP BY`, date ranges), why dashboards should not load all rows, writing activity entries from services.
- **Build:** `Activity` table and writers (status change, send, reply, resume upload, job added); `/dashboard/*` endpoints; dashboard wired to API.
- **Done when:** counts match a manual check in the database; dashboard loads under 500 ms with 500 pipeline entries (measured in logs).

**Stage 4 complete when:** the sent-to-replied-to-interview journey is fully tracked in the app and the dashboard numbers match the database.

**Stage 4 code to read when you finish:**
`server/src/modules/pipeline/` (transition rules and transactions), `modules/dashboard/` (aggregate queries), `modules/outreach/` (sync), `client/src/features/pipeline/` (optimistic updates).

---

## Stage 5 — Testing and Deployment

**Goal:** the app is tested, reviewed for security, and running on the internet for me.

### Session 5.1 — Automated tests
- **Concepts:** unit vs integration vs end-to-end tests, test database, fixtures, mocking external services behind interfaces.
- **Build:** Vitest for unit tests (matching, validators, transitions, crypto, placeholders); Supertest integration tests for auth-protected routes, resumes, drafts, send idempotency; a small Playwright (or similar) flow for login → upload → draft → pipeline; `npm test` runs everything.
- **Done when:** all tests pass locally; the send-idempotency and ownership tests exist and pass.
- **Your part:** the ownership test (second user ID gets 404 on every resource type).

### Session 5.2 — Security review and hardening
- **Concepts:** OWASP Top 10 applied to this app, dependency auditing, rate limits, secret handling.
- **Build:** `helmet`, rate limits on `/auth/*` and AI endpoints, `npm audit` review, log scan for tokens and email bodies.
- **Done when:** every item in ARCHITECTURE §12 is ticked with evidence in `docs/SECURITY_REVIEW.md`.
- **Your part:** go through the checklist yourself and try to break ownership and login; record what you tried.

### Session 5.3 — Deployment
- **Concepts:** build vs runtime environments, environment variables per host, cross-site cookies and the Vercel rewrite, migrations in production (`prisma migrate deploy`), rollback.
- **Build:** Vercel frontend project with `/api` rewrite; Render (or Railway) backend; managed Postgres; production OAuth redirect URIs; `docs/DEPLOY.md` runbook.
- **Done when:** on the live URL: login, resume upload, one test draft, and a test email to myself all work.

**Stage 5 complete when:** the app runs on the internet, tests pass, and the runbook lets you redeploy without me.

---

## Mapping to ROADMAP milestones

| Stage/session | ROADMAP milestone |
|---|---|
| 1.x | M1 |
| 2.1 | M2 |
| 2.2 | M3 |
| 2.3 | M4 |
| 2.4, 2.5 | M5, M6 |
| 3.x | M7 |
| 4.x | M8 |
| 5.x | M9 |

---

## Session Report Template

After every session, the assistant writes this block and appends it to `docs/PROGRESS.md`:

```
## Session <number> — <name>   (date)

Status: DONE / PARTIAL / BLOCKED

### Done
- <things built, with the user-visible result>

### Verified
- <commands run and results, e.g. `npm run build` passed; login tested manually>

### Still required in this session (if any)
- <unfinished items, and why>

### Still required for the stage
- <items from later sessions that this session exposed>

### Your action items
- <things only you can do: accounts, keys, manual tests, reviews, your "Your part" tasks>

### Code to read
- `path/to/file.ts` — what it does and which function to look at
- `path/to/other.ts:LINE` — ...

### Questions / decisions needed
- <open items>
```

`docs/PROGRESS.md` also keeps a one-table overview of all sessions with their status, updated after each report.
