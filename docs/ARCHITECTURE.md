# Architecture

Status: Proposed (Phase 1). Decisions here are recommendations; each one needs approval before implementation.

---

## 1. Architectural Style

**Modular monolith.** One backend service (Express + TypeScript) with feature modules, one frontend (React + Vite), one PostgreSQL database.

Why not microservices: one developer, one user, shared data (a resume is used by matching, outreach, and the dashboard). Splitting would add network calls, deployment pipelines, and distributed-failure cases without any benefit at this scale. Module boundaries inside the monolith give most of the maintainability benefit at none of the operational cost.

Why not "frontend and backend in one Next.js app": the brief asks for separated frontend and backend. Keeping them separate also makes the backend's API and auth logic easier to learn and reason about.

## 2. System Context

```
        Browser (React SPA, Vite build)
              │   HTTPS, cookies (session)
              ▼
   ┌──────────────────────────┐
   │ Vercel (static frontend) │  rewrites /api/* ──► backend (same-site)
   └──────────────────────────┘
              │
              ▼
   ┌──────────────────────────────────────────────┐
   │ Express API (Render / Railway)               │
   │  modules: auth · users · resumes · jobs ·   │
   │  companies · matching · outreach ·          │
   │  integrations(google) · pipeline · dashboard│
   └───────┬──────────────┬───────────────┬──────┘
           │ Prisma       │ HTTPS         │ HTTPS
           ▼              ▼               ▼
     PostgreSQL       Google (OAuth,   Gemini API
     (Neon/Supabase)  Gmail API)       (extraction, drafts)
           │
           ▼
     Object storage (Supabase Storage) — resume PDFs
```

## 3. Layers Inside the Backend

Each module follows the same vertical slice:

```
routes/        HTTP path + method → controller. No logic.
controllers/   Read request (validated input), call a service, shape the response.
services/      Business rules. Pure TypeScript where possible. No req/res objects.
repositories/  All Prisma queries live here. Every query takes userId.
schemas/       Zod schemas for input and output of the module.
```

Why this split: business rules (e.g., "a pipeline status can move from REJECTED to CLOSED only") are testable without starting Express or a database. Controllers stay thin. Prisma calls are contained, so changing the ORM affects one folder.

Dependencies flow one way: `routes → controllers → services → repositories`. Services may call other modules' services but not their repositories.

### Cross-cutting middleware
- `requestId` — assigns an ID per request, adds it to logs and to the error response.
- `requireAuth` — loads the session from the cookie, attaches `req.user`, rejects otherwise.
- `originCheck` — for POST/PUT/PATCH/DELETE, the `Origin` header must equal the allowed frontend origin (CSRF defence in addition to `SameSite`).
- `validate(schema)` — parses `body`, `query`, `params` with Zod; returns 400 with field details on failure.
- `errorHandler` — the only place that turns exceptions into HTTP responses. Known errors are `AppError` subclasses (`NotFound`, `Conflict`, `Unauthorized`, `ValidationError`, `ExternalServiceError`). Anything else becomes a 500 with no internal detail.
- `rateLimit` — applied to `/auth/*` and to AI generation endpoints (protects my Gemini quota and limits abuse).

## 4. Backend Folder Structure

```
server/
  prisma/
    schema.prisma
    migrations/
  src/
    app.ts              create Express app (middleware, routes)
    server.ts           start HTTP server (reads config, listens)
    config/             env parsing with Zod (fails fast on bad env)
    middleware/
    routes/             index.ts mounts /api/v1/*
    modules/
      auth/
      users/            profile, skills
      resumes/
      jobs/             jobs, job sources, CSV import, bookmarks
      companies/        companies, contacts, notes
      matching/         scoring algorithm (pure functions) + service
      outreach/         drafts, templates, messages, sending, LinkedIn drafts
      integrations/
        google/         OAuth client, Gmail client, token store
        gemini/         Gemini client, prompt builders, output schemas
      pipeline/         statuses, transitions, history
      dashboard/        aggregate queries
    utils/              errors, logger, crypto, pagination, dates
    lib/
      prisma.ts         single PrismaClient instance
  tests/
```

Integrations live under `modules/integrations/` so that Google and Gemini are treated as external adapters. Services talk to an interface (e.g., `MailSender`), not directly to the Gmail SDK, which makes them replaceable and easy to fake in tests.

## 5. Frontend Architecture

```
client/src/
  app/              router, providers (QueryClient, theme), layout shell
  pages/            one file per route (Dashboard, Jobs, JobDetail, Companies,
                    CompanyDetail, Pipeline, Outreach, Resumes, Profile, Settings, Login)
  components/
    ui/             design-system primitives: Button, Input, Select, Dialog, Badge, Card...
    domain/         JobCard, PipelineCard, ResumeScoreBar, DraftEditor...
  features/         per-domain logic: api hooks, forms, schemas
    jobs/  companies/  resumes/  outreach/  pipeline/  dashboard/  auth/
  services/         typed fetch wrapper (base URL, credentials, error parsing)
  store/            Zustand stores for UI state only (theme, filters if needed)
  types/            shared request/response types (or imported from shared package)
  utils/            formatting, date helpers
```

### State ownership rule
- **Server state** (anything from the API) → TanStack Query. Query keys follow `['jobs', filters]`, `['companies', id]`, etc. Mutations invalidate the relevant keys.
- **Form state** → React Hook Form, with Zod schemas as resolvers. The same Zod schemas used in the API can be shared (see Section 9).
- **UI state** (theme, sidebar open, selected filters that should survive navigation) → Zustand, or URL search params for filters (preferred: shareable and back-button friendly).
- **Local component state** → `useState`. Default for everything else.

Why this matters: most bugs in CRUD apps come from copying server data into client stores and letting them drift. Keeping server data in Query avoids that.

### Routing
React Router with a route per page. Protected routes are wrapped in a layout that checks `GET /auth/me` through Query; unauthenticated users go to `/login`.

### Styling
Tailwind CSS with CSS variables for colours (`--surface`, `--text-muted`, `--accent`) so light/dark is a variable swap, not a second stylesheet. Design tokens are defined once in `tailwind.config`.

## 6. Authentication and Authorisation

### 6.1 Sign-in (OpenID Connect via Google)
Authorisation Code flow on the backend (confidential client):

1. `GET /api/v1/auth/google/login` — generate `state` (random, stored in a short-lived signed cookie) and PKCE `code_verifier` (stored similarly); redirect to Google with scopes `openid email profile`.
2. Google redirects to `GET /api/v1/auth/google/callback?code&state`.
3. Server verifies `state`, exchanges `code` (+ `code_verifier`, + client secret) for tokens, verifies the ID token (signature, `aud`, `iss`, `exp`, `email_verified`).
4. Server checks the email is on the allow-list. If not, 403.
5. Upserts `User` by `googleSub`. Creates a `Session` row with a random 32-byte token; stores only its SHA-256 hash in the DB.
6. Sets cookie `sid` = token: `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=14 days`.
7. Redirects to the frontend.

The frontend never sees a Google token. It only knows it is logged in via `GET /auth/me`.

Why a server-side session instead of a JWT in localStorage: a session can be revoked instantly (logout, lost device), and JWTs in localStorage are readable by any injected script (XSS).

### 6.2 Gmail connection (incremental consent)
Separate from sign-in, so that a user who only browses never grants mail access.

1. `GET /api/v1/integrations/google/gmail/connect` (authenticated) — redirect to Google with `gmail.send` (+ `gmail.readonly` if approved), `access_type=offline`, `prompt=consent`, and a `state` that records the purpose (`gmail`).
2. Callback stores the refresh token encrypted in `GoogleAccount` (see DATABASE.md).
3. Access tokens are not stored; the Google client library refreshes them from the stored refresh token when needed.
4. `DELETE /api/v1/integrations/google/gmail` — call Google's revoke endpoint, then delete the row.

### 6.3 Token encryption
- Algorithm: AES-256-GCM (authenticated encryption; tampering is detected).
- Key: 32 bytes from env `TOKEN_ENCRYPTION_KEY` (base64). Never in the DB or the repo.
- Stored value: `iv || authTag || ciphertext`, base64. A new random 12-byte IV per encryption.
- Key rotation is a later concern; store a `keyVersion` column now to make it possible.

### 6.4 Authorisation
Single owner, but every row has `userId`. Repositories accept `userId` as a required argument. Example: `findCompany(userId, id)` returns null if the company belongs to another user, which becomes a 404 (not 403) to avoid leaking existence.

## 7. Key Flows

### 7.1 Resume upload and extraction
1. `POST /resumes` (multipart). `multer` with memory storage and a 5 MB limit.
2. Check magic bytes start with `%PDF-`. Reject otherwise.
3. Upload bytes to Supabase Storage under `users/{userId}/resumes/{uuid}.pdf`.
4. Extract text with a PDF text library (candidate: `pdf-parse` or `unpdf`; decide in M4 after a quick test on a real resume).
5. Create the `Resume` row with `parseStatus = PROCESSING`. For the MVP, steps 4–7 run inside the request, since a resume is small and the call takes seconds. Revisit with a background job if it times out.
6. Send extracted text to Gemini with a JSON schema prompt. Validate the response with Zod. If validation fails, retry once with the error message, then store `status = NEEDS_REVIEW` and keep the raw text so I can edit manually.
7. Store `parsedJson`; I review and edit in the UI.

### 7.2 Matching
Pure function: `score(resumeProfile, job, weights) → { total, breakdown, matchedSkills, missingSkills }`. No I/O. Easy to unit-test. Service loads the rows, calls the function, upserts `MatchResult` with `algorithmVersion`. Recomputation trigger: resume or job updated, or the user clicks "recalculate". (Details in M5.)

### 7.3 Draft generation
1. Service gathers context: company record, chosen contact, optional job, selected resume projects/skills, profile headline, style.
2. Builds a prompt from a versioned template (`outreach/prompts/v1.ts`). The prompt says: use only the facts given, no invented claims, under N words, no exaggeration.
3. Calls Gemini with JSON output `{ subject, body }` validated by Zod.
4. Stores an `OutreachDraft` with `model`, `promptVersion`, and the input snapshot (for reproducibility). Returns it. Nothing is sent.

### 7.4 Sending email
1. `POST /outreach/drafts/:id/send` with `{ confirm: true }` — the server rejects if not confirmed.
2. Atomically set draft status `SENDING` (conditional update: only if currently `DRAFT`). This prevents double-send on a double-click or retry.
3. Build an RFC 2822 message (From, To, Subject, body text), base64url-encode it, call Gmail `users.messages.send`.
4. On success: store `OutreachMessage` (direction OUTBOUND, gmailMessageId, threadId), set draft `SENT`, update pipeline (`lastContactedAt`, status → CONTACTED, next follow-up date suggested +5 days, editable).
5. On a network error where the request may have reached Google, the draft moves to `SEND_FAILED` with an explanation, and the user checks Gmail's Sent folder before any retry. This is deliberate: a duplicate email is worse than a manual check. The UI says so.

### 7.5 Reply sync
For each outbound message with a thread ID from the last 30 days: `users.threads.get`, find messages not from me that are not yet stored, insert as INBOUND, set pipeline to REPLIED if currently CONTACTED. Triggered by button only in MVP.

## 8. API Design Principles

- Base path `/api/v1`. JSON request and response bodies.
- Resource-oriented URLs; actions as sub-resources (`POST /outreach/drafts/:id/send`).
- Consistent envelope (details in API.md): success `{ data, meta? }`, error `{ error: { code, message, details?, requestId } }`.
- Lists are paginated with `limit` and `cursor` (cursor = last ID + sort key, base64). Offset pagination is fine too; cursor is chosen because it is stable as rows change.
- Validation errors: 400 with `details` per field. Auth: 401. Ownership mismatch or missing: 404. Conflicts (e.g., duplicate company): 409. External failure: 502 with a safe message.
- Times in ISO 8601 UTC. Dates (follow-up date) as `YYYY-MM-DD`.

## 9. Shared Code

Zod schemas and TypeScript types are needed on both sides (form validation in the client, input validation in the server). Options:

- **A. Duplicate** the small set of shared types. Simple; drift risk.
- **B. npm workspaces with a `shared/` package** containing Zod schemas and types. One source of truth; small setup cost (~30 min).

**Recommendation: B**, introduced at M1 when the second project folder is created. It is the most useful real-world pattern to learn from this project, and the cost is a single `package.json`. (Needs your approval; it is a structural decision.)

## 10. Deployment Topology

| Part | Host | Why |
|---|---|---|
| Frontend (static) | Vercel | Free, fast CDN, preview deployments per branch. |
| Backend (Express) | Render (or Railway) | Long-lived Node process, simple config, works with Express without rewriting into serverless functions. |
| Database | Neon or Supabase Postgres | Managed Postgres with free tier and backups. |
| Resume files | Supabase Storage | Private bucket; access via server-generated signed URLs. |

### Cross-site cookie problem (important)
If the frontend is on `app.vercel.app` and the API on `api.onrender.com`, these are different sites. Browsers block or restrict third-party cookies, so the session cookie would fail.

**Chosen solution:** make the API same-site. Vercel rewrites `/api/*` to the Render backend, so the browser only talks to the Vercel domain. The session cookie then works with `SameSite=Lax` and no CORS credentials setup.

In development, Vite's `server.proxy` does the same job locally.

Alternatives considered: `SameSite=None; Secure` with CORS credentials (works, but more configuration and more ways to get it wrong); putting both on one custom domain (cleanest, needs a domain I may not want to buy yet).

### Environments
- `development` — local Postgres (Docker or Neon dev branch), Google OAuth redirect to `http://localhost:…`.
- `production` — managed services, separate OAuth client with production redirect URI.
- Secrets: local `.env` (git-ignored), production in each host's dashboard. `.env.example` lists the variable names without values.

## 11. Proposed Dependencies

The brief asks not to add dependencies silently. Each dependency below is proposed with its reason. None is added until approved.

| Package | Purpose | Why this and not something else |
|---|---|---|
| `express` | HTTP server | Required by the brief. |
| `@prisma/client`, `prisma` | ORM and migrations | Required by the brief; typed queries and migration history. |
| `zod` | Validation (both sides) | Required by the brief; one schema language everywhere. |
| `googleapis` (or `google-auth-library` + Gmail REST) | Google OAuth and Gmail API | Official client. Using raw REST would teach more but is error-prone for OAuth refresh; decide at M2. |
| `@google/genai` | Gemini API client | Official SDK for the current Gemini API. |
| `multer` | Multipart upload parsing | Standard for Express file uploads. |
| PDF text library (`unpdf` or `pdf-parse`) | Extract PDF text | Decide after testing on a real resume. |
| `pino` | Structured logging | Fast JSON logger; standard in Node. |
| `helmet` | Security headers | One line of setup; avoids hand-writing headers. |
| `cookie-parser` | Read cookies | Small; alternatively parse the header manually as an exercise. |
| `dotenv` | Load `.env` locally | Standard; Node also supports `--env-file` natively, so this may be unnecessary. |
| Frontend: `react`, `react-dom`, `react-router-dom`, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `zustand`, `tailwindcss`, `vite`, `typescript` | As required by the brief | Required. |
| Dev: `vitest`, `supertest`, `eslint`, `prettier` | Tests and quality | Vitest is native to Vite; supertest tests Express routes. |

Not included: a UI component library (build a small set of primitives yourself: good for learning, and avoids generic AI-looking UIs); a charting library; a job-scraping framework; Redis; a queue.

## 12. Security Checklist (applied from M3 onward)

- [ ] Session cookie `HttpOnly; Secure; SameSite=Lax`.
- [ ] Session token stored hashed; sessions expire and can be revoked.
- [ ] OAuth `state` and PKCE verifier checked on callback.
- [ ] ID token verified (signature, audience, issuer, expiry, `email_verified`).
- [ ] Email allow-list enforced.
- [ ] Refresh token encrypted (AES-256-GCM); never logged; never returned by any endpoint.
- [ ] Every repository query scoped by `userId`.
- [ ] Zod validation on all inputs including query strings and file metadata.
- [ ] File upload: size limit, PDF magic bytes check, random storage keys (no user-controlled names in paths).
- [ ] Rate limits on `/auth/*` and AI endpoints.
- [ ] `helmet` headers; CORS restricted to the frontend origin if CORS is used at all.
- [ ] Error handler never returns stack traces or SQL errors in production.
- [ ] Secrets only from environment; `.env` in `.gitignore`; no secrets in client bundle (only `VITE_*` public values).
- [ ] Dependencies audited (`npm audit`) before each deploy.
- [ ] Prompt injection: resume text is untrusted input to Gemini; outputs are validated against a schema and never executed or rendered as HTML.
- [ ] Rendered email/draft text in React is escaped by default; no `dangerouslySetInnerHTML`.

## 13. Logging and Observability

- Logger: `pino`, JSON in production, pretty in development.
- Each request log: method, path, status, duration, requestId, userId (when known). No bodies, no cookies, no tokens.
- External calls (Google, Gemini) log operation name, duration, and success/failure, not payloads.
- Errors log the stack trace server-side only.

## 14. Technical Risks (architecture view)

| Risk | Impact | Mitigation |
|---|---|---|
| Cross-site cookies break login in production | Login fails after deploy | Same-site rewrite on Vercel (Section 10); test the deployed flow in M9 before relying on it. |
| Gmail OAuth consent screen in "Testing" status expires refresh tokens after 7 days for some scopes | Gmail stops working weekly | Check current Google rules when setting up M2; plan a re-connect button; consider publishing the app to production for personal use (verify the current policy at the time). |
| Restricted Gmail scope (`gmail.readonly`) needs Google's verification / security assessment for public apps | Reply sync may not be approved | Reply sync is optional; manual logging is the fallback (see PRD FR-O8). |
| Gemini returns malformed JSON | Extraction or draft fails | Zod validation, one retry with the error, then graceful fallback to manual entry. |
| Free hosting sleeps | First request after idle is slow (30s+) | Acceptable for personal use; document it; upgrade if annoying. |
| Double send after network failure | Duplicate outreach | `SENDING` state + "check Gmail before retry" UI (Section 7.4). |
| Prisma migrations drift from DB | Broken deploys | Only `prisma migrate` for schema changes; never edit the DB by hand. |
| Matching quality is poor with keyword-only skills | Bad recommendations | Skill taxonomy with synonyms (e.g., "Postgres" = "PostgreSQL"); evaluate on my 10 real jobs before tuning. |
| Scope creep (scraping, enrichment, analytics) | Project never ships | MVP scope is fixed in the PRD; new ideas go in "Future". |
