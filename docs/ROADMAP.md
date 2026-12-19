# Roadmap: Milestones, Dependencies, and Learning Goals

Status: Proposed (Phase 1). Nothing is implemented until you approve this roadmap.

Each milestone has: the goal, the concepts you will learn first (explained before any code), what I will build, what you will build yourself, the definition of done, and the dependencies.

Dependency summary:

```
M0 Planning ──► M1 Repo & frontend shell ──► M2 Backend foundation ──► M3 Auth
                                                                  │
                           ┌──────────────────────────────────────┤
                           ▼                                      ▼
                  M4 Profile & resumes                  M5 Companies & jobs
                           │                                      │
                           └──────────────┬───────────────────────┘
                                          ▼
                                 M6 Matching engine
                                          │
                                          ▼
                 M7 Outreach & Gmail (needs M3 + M4 + M5)
                                          │
                                          ▼
                 M8 Pipeline & dashboard (needs M5 + M7)
                                          │
                                          ▼
                 M9 Hardening, testing & deployment
```

Note on the phase numbering in the brief: brief Phases 2–9 map to M1–M9 below, with Phase 1 = M0.

---

## M0 — Planning (this milestone)

- **Deliverables:** `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/API.md`, `docs/ROADMAP.md`.
- **Your action:** review, answer the open questions in PRD §10, approve or change the decisions marked "recommendation" or "needs approval".
- **Done when:** you have approved the docs in writing (a short reply is enough) and answered PRD Q1 (Google Cloud) and Q3 (Gemini tier) or said when you will.

---

## M1 — Repository and frontend foundation

**Goal:** a running React app with routing, theme, layout, and design tokens. No backend yet.

**Concepts first:**
- How Vite works (dev server, ES modules, production build) and why it is faster than older bundlers.
- TypeScript strict mode: what `strict`, `noImplicitAny`, and `strictNullChecks` catch.
- Monorepo basics with npm workspaces (only if D-decision in ARCHITECTURE §9 is approved).
- Component composition, props, and why state should live as low as possible.
- Tailwind's utility model and CSS variables for theming.

**I will build:** project scaffold (`client/`, `server/` placeholder, root `package.json` with workspaces if approved), ESLint and Prettier config, Tailwind with design tokens, app shell (sidebar, header, theme toggle), route placeholders for all pages, a small set of UI primitives (Button, Input, Card, Badge).

**You will build:** the `Badge` component for pipeline statuses (variant mapping), and the theme toggle hook `useTheme` (persist choice in localStorage; respect `prefers-color-scheme`).

**Done when:**
- `npm run dev` shows the shell in light and dark mode with no console errors.
- `npm run build` passes with strict TypeScript.
- Every route from the PRD navigation renders a placeholder.

**Depends on:** M0.

---

## M2 — Backend foundation

**Goal:** an Express + TypeScript server with config, logging, error handling, validation, and a database connection, with no business features.

**Concepts first:**
- Node.js event loop and why `async/await` is not magic: promises, error propagation, unhandled rejections.
- Express middleware pipeline: `(req, res, next)`, why error middleware has four arguments.
- Environment configuration and "fail fast" validation with Zod.
- Relational database basics: tables, keys, foreign keys, transactions. Running PostgreSQL locally (Docker or a Neon dev branch).
- Prisma: schema, client, migrations.
- Structured logging and request IDs.

**I will build:** `server/` scaffold, `config/env.ts` (Zod-validated environment), `app.ts` / `server.ts` split, `requestId`, `errorHandler`, `AppError` classes, `validate` middleware, `GET /health`, Prisma setup with an empty migration, `.env.example`.

**You will build:** a `ConflictError` and a test for `errorHandler` (status and envelope), and the `validate` middleware's unit test for a bad body.

**Done when:**
- `GET /api/v1/health` returns the envelope with a `requestId`.
- A bad env variable stops the server at startup with a clear message.
- An unknown route returns 404 with the error envelope.
- A thrown error in a route returns 500 without leaking the message in production mode.

**Depends on:** M1 (for the frontend proxy later), M0 (schema decisions).

---

## M3 — Database schema and authentication

**Goal:** Google sign-in works end to end. Sessions are stored hashed. Only the allow-listed email can log in.

**Concepts first:**
- OAuth 2.0 vs OpenID Connect: what an access token, ID token, and refresh token each mean.
- Authorization Code flow, why the code is exchanged on the server, `state` (CSRF defence), and PKCE.
- Sessions vs JWTs: revocation, storage, XSS and CSRF, cookie attributes (`HttpOnly`, `Secure`, `SameSite`).
- Hashing (SHA-256) for stored tokens vs encryption (AES-GCM) for tokens we must read back.
- Why `userId` filtering is the core of authorization in a single-user app.

**I will build:** `User`, `Session` tables and migration; `requireAuth` middleware; `originCheck` middleware; auth module (login, callback, me, logout); session creation/validation service.

**You will build:** the Google Cloud OAuth client setup (with my guidance step by step, since it is manual), and a repository function `findSessionByToken` with the hashing logic written by you, reviewed by me.

**Done when:**
- Login via Google creates a `User` and a `Session`; the cookie is `HttpOnly` and `SameSite=Lax`.
- A non-allow-listed email is refused with 403.
- `/auth/me` returns 401 without a cookie and 200 with it.
- Logout invalidates the session on the server (reusing the old cookie fails).
- Manual test checklist in `docs/` passes.

**Depends on:** M2. Needs PRD Q1 answered (Google Cloud project).

---

## M4 — Profile and resume management

**Goal:** upload a PDF, extract its text and structured data with Gemini, correct it, keep versions, mark one as primary.

**Concepts first:**
- `multipart/form-data` and why files are not sent as JSON.
- Object storage (Supabase Storage) vs database blobs; signed URLs.
- PDF text extraction limits (scanned PDFs, columns, tables).
- Calling an LLM from a backend: keys stay server-side, prompts are versioned, output is validated, failures are handled.
- Structured output with a JSON schema and Zod, and what to do when the model is wrong.
- Transactions: swapping the primary resume atomically (`UPDATE ... WHERE` + partial unique index).

**I will build:** `Resume` and related tables, skill vocabulary seed (with aliases), upload endpoint with checks, storage adapter, PDF text extraction, Gemini extraction service with prompt v1 and Zod schema, resume CRUD and primary swap, the Resume UI (upload, list, editor with React Hook Form).

**You will build:** the primary-swap transaction (service function + test), and the frontend resume editor's "add project" form with Zod validation.

**Done when:**
- Uploading a real resume (text-based PDF) produces parsed fields within ~15 seconds.
- A non-PDF with a `.pdf` name is rejected.
- Editing an extracted field persists and is returned on reload.
- Only one resume is primary at any time (test with two concurrent requests).
- Deleting a resume removes the storage object.

**Depends on:** M3 (ownership), D1 decision (relational vs JSONB).

---

## M5 — Companies, contacts, and internship discovery

**Goal:** a company database with contacts, manual and CSV job entry, job search with filters, bookmarks, and duplicate detection.

**Concepts first:**
- Data normalisation: why `Company` and `Contact` are separate and when denormalising is justified.
- Unique constraints and what they protect against (duplicates under concurrency).
- Query design: filters, pagination (cursor vs offset), and indexes (`EXPLAIN` basics).
- The adapter pattern for job sources (interface + implementations) without building the adapters yet.
- Normalising text for dedupe (case, punctuation, whitespace) and why perfect dedupe is impossible.

**I will build:** `Company`, `Contact`, `Note`, `JobSource`, `JobPosting`, `JobSkill`, `Bookmark`, `IngestionRun` tables; company and contact CRUD; job CRUD; job search with filters; CSV import with dry-run; bookmarks; Companies and Jobs pages with filter bar.

**You will build:** the dedupe key function (`normalizeDedupeKey`) with unit tests covering casing, punctuation, and "Acme Inc." vs "Acme".

**Done when:**
- 500 jobs load and filter in under 500 ms server time (measured with logging).
- Importing the same CSV twice creates no duplicates.
- Deleting a company with a pipeline entry is blocked or handled as decided in DATABASE §3.4.
- Each job shows source URL and last verified date.

**Depends on:** M3. Can run in parallel with M4 after M3 is done.

---

## M6 — Matching engine

**Goal:** transparent, explainable scores for resume vs job, with matched/missing skills and recommendations.

**Concepts first:**
- Weighted scoring: normalisation to 0–1, weights, and why weights must sum to 1.
- Set operations for skills (intersection, difference) and why alias normalisation comes first.
- Pure functions and testability: why the scorer does no I/O.
- Caching computed results and invalidation (algorithm version, resume and job updates).
- Evaluating a heuristic: picking 10 real jobs, labelling them by hand, and checking the top 5.

**I will build:** `score()` pure function v1 (skills, role, experience, location components), `MatchResult` storage, match and recommendations endpoints, the score bar and breakdown UI on job detail.

**You will build:** the experience-fit function (overlap of required range vs my years) with unit tests, and the hand-labelled evaluation set of 10 jobs (you judge; I compare the ranking).

**Done when:**
- The scorer has ≥ 90% unit test coverage for pure functions.
- Every score in the UI can be explained from the breakdown.
- The recommendation list for my primary resume matches my own top-5 judgement on the evaluation set for at least 3 of 5 jobs (a rough target; tune weights, don't fake results).

**Depends on:** M4 (resume data) and M5 (job data).

---

## M7 — Personalised outreach and Gmail integration

**Goal:** generate an email or LinkedIn DM draft with AI, edit it, send it from my Gmail after confirmation, and keep the history.

**Concepts first:**
- Google OAuth incremental consent and the difference between sign-in and API access.
- Refresh tokens: lifecycle, revocation, "Testing" consent screen expiry (PRD risk; verify current policy).
- Encrypting secrets at rest (AES-256-GCM): IV, auth tag, key management.
- Gmail API: `messages.send`, RFC 2822 message format, base64url encoding, threads.
- Idempotency and "at least once" vs "exactly once" in external APIs; the `SENDING` state machine.
- Prompt design: giving the model only the facts it may use; style parameters; output schemas; prompt versioning.
- Email deliverability basics (SPF/DKIM are handled by Gmail; practical limits and sending pace).

**I will build:** Gmail connect/callback/disconnect flow, encrypted token storage, Gmail client wrapper behind a `MailSender` interface, `OutreachDraft` and `OutreachMessage` tables, draft generation service with prompt v1 and output schema, send service with conditional status transition, templates CRUD, messages timeline, the Outreach UI (draft editor, style picker, confirm dialog, timeline).

**You will build:** the AES-GCM encrypt/decrypt helpers with a test for tamper detection (a changed byte must throw), and the `buildRawEmail` function (RFC 2822 with correct headers, base64url) with a test.

**Done when:**
- Connecting Gmail stores an encrypted refresh token and no token appears in any API response or log line (check with a grep of logs).
- A draft can be sent once; a double-click sends once (test with two concurrent calls).
- The sent email appears in my Gmail Sent folder with the correct subject and body.
- The company timeline shows the outbound message.
- Draft generation uses only facts from the input snapshot (reviewed manually on 3 drafts).
- Reply sync is either working (if `gmail.readonly` is approved) or the manual log form works.

**Depends on:** M3 (auth), M4 (resume), M5 (company, contacts). PRD Q2 (readonly scope) and Q3 (Gemini tier), Q6 (sign-off) before this milestone starts.

---

## M8 — Application tracking, pipeline, and dashboard

**Goal:** the CRM pipeline with statuses, notes, dates, history, a Kanban board, a table view, and a dashboard with counts and activity.

**Concepts first:**
- State machines: statuses, allowed transitions, and where to enforce them (service layer vs database).
- Audit history design: append-only status change rows.
- Aggregate queries (`COUNT`, `GROUP BY`, date ranges) and why dashboards should not load all rows.
- Optimistic updates in TanStack Query: update the cache immediately, roll back on error.
- Drag and drop with native HTML5 events (or `@dnd-kit` if approved): accessibility trade-offs and keyboard alternatives.
- Time zones and dates: why follow-up dates are calendar dates, not timestamps.

**I will build:** `PipelineEntry`, `PipelineStatusChange`, `Activity`, `Note` usage; pipeline endpoints (board, table, move, patch, history); dashboard endpoints; Kanban and table views; dashboard page with counts, funnel, weekly chart, due list, and activity feed.

**You will build:** the transition rules function with unit tests (start with the permissive rule set, add one restrictive rule of your choice), and the keyboard-accessible "move card" menu as an alternative to drag.

**Done when:**
- Moving a card updates the status, writes a history row, and shows the change after reload.
- A follow-up set for yesterday shows in the due list.
- The dashboard loads in < 500 ms server time with 500 pipeline entries.
- Every Kanban action is possible with the keyboard alone.

**Depends on:** M5 (companies), M7 (messages, for "sent" and "replied" counts).

---

## M9 — Testing, security, and deployment

**Goal:** the app is safe to leave running on the internet: tests, security review, production deployment, and documentation.

**Concepts first:**
- Testing pyramid: unit, integration (against a real test database), end-to-end (a few flows only).
- Security review using the checklist in ARCHITECTURE §12; OWASP Top 10 mapped to this app.
- Deployment: build vs runtime environments, environment variables per environment, rollbacks, health checks.
- Cross-site cookies and the Vercel rewrite (ARCHITECTURE §10).
- Backups and migrations in production (`prisma migrate deploy`, never `db push`).

**I will build:** Vitest and Supertest setup; integration tests for auth, resumes, and drafts; rate limits; `helmet`; a production build config; Vercel rewrite and Render service; the deployment runbook in `docs/DEPLOY.md`.

**You will build:** the security review: go through the checklist line by line, try to break ownership (log in as a second Google account, or simulate one with a different `userId` in tests), and record findings in `docs/SECURITY_REVIEW.md`. Also write the "how to rotate the encryption key" note.

**Done when:**
- All integration tests pass in CI (GitHub Actions is optional; local `npm test` is the minimum).
- `npm audit` shows no high-severity issues in production dependencies, or they are explained.
- Production login, resume upload, and a test email to myself work from the deployed URL.
- Ownership test: a second user's resource ID returns 404.

**Depends on:** M3–M8.

---

## Milestone Summary

| Milestone | Brief phase | Main outcome | Depends on | Your key learning |
|---|---|---|---|---|
| M0 | 1 | Approved plan | — | Requirements and trade-offs |
| M1 | 2 | Frontend shell | M0 | React, TS, Tailwind, Vite |
| M2 | 3 | Backend foundation | M1 | Express, errors, config, Prisma |
| M3 | 3 | Google sign-in | M2 | OAuth, sessions, cookies |
| M4 | 4 | Resumes | M3 | Files, LLMs, transactions |
| M5 | 5 | Companies & jobs | M3 | Data modelling, indexes, dedupe |
| M6 | 6 | Matching | M4, M5 | Scoring, pure functions, evaluation |
| M7 | 7 | Outreach & Gmail | M3–M5 | Refresh tokens, encryption, idempotency |
| M8 | 8 | Pipeline & dashboard | M5, M7 | State machines, aggregates |
| M9 | 9 | Hardening & deploy | M3–M8 | Testing, security, deployment |

## Technical Risks Specific to Milestones

| Risk | Milestone | Early signal | Plan B |
|---|---|---|---|
| PDF extraction is poor on my resume layout | M4 | Test on my real PDF in the first hour | Manual paste of text; or a different parser |
| Gemini structured output is unreliable | M4, M7 | Schema failures > 10% in a test batch of 10 resumes | Shorter schema, retry with error, or manual fallback |
| Gmail consent screen expires refresh tokens | M7 | Gmail fails after 7 days | Publish the OAuth app for personal use; reconnect button |
| Reply sync needs restricted scope | M7 | Google rejects or the scope is not approved | Manual reply logging (already in API.md §10.3) |
| Scope creep | All | A feature is added to the chat that is not in the PRD | Add to "Future" section, do not build |
| Learning slows delivery | All | A milestone takes > 2× estimate | Agree on a reduced scope for that milestone rather than skipping the learning |

## How We Will Work Together

- Each milestone starts with a short concept explanation and an implementation plan (files, functions, tests). You confirm before code is written.
- I will write code in small sections (one module or one function group at a time) with an explanation of each important function.
- You will write the parts marked "You will build". I will review them and point out bad practices, with reasons.
- I will not add a dependency or change the architecture without listing it first (see ARCHITECTURE §11).
- At the end of each milestone: a short written summary of what was built, what was learned, and what I would do differently. Stored in `docs/milestones/`.
- Estimated effort is not given in days here: the pace depends on how much time you have each week. Milestones are sized so each one ends in a working, demonstrable state.
