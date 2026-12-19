# Progress Log

Overview of every session. Detailed reports are appended below the table after each session. Plan: see `docs/STAGES.md`. **Current status in one place: `docs/STATUS.md`.**

| Session | Name | Status |
|---|---|---|
| 1.1 | Scaffold and design system | DONE (review pending) |
| 1.2 | Application shell and routing | DONE (browser check pending) |
| 1.3 | Core pages with placeholder data | DONE (browser check pending) |
| 1.4 | Outreach, pipeline, dashboard, resumes, profile, settings UI | DONE (browser check pending) |
| 2.1 | Server foundation | DONE |
| 2.2 | Authentication | DONE in code (live Google test pending credentials) |
| 2.3 | Profile and resumes | DONE in code (AI extraction waits for a Gemini key; Supabase storage deferred) |
| 2.4 | Companies and contacts | DONE (open roles still placeholder until 2.5) |
| 2.5 | Jobs, bookmarks, CSV import, matching | DONE (experience rule and hand-labelled check still to review) |
| 2.6 | Startup job discovery (from the ingestion guide) | BUILT, dry run verified, not saved yet, not merged |
| 3.1 | Gmail connection | Not started |
| 3.2 | Templates and AI draft generation | Not started |
| 3.3 | Sending email | Not started |
| 3.4 | LinkedIn DM drafts and timeline | Not started |
| 4.1 | Reply sync and message history | Not started |
| 4.2 | Pipeline (CRM) | Not started |
| 4.3 | Dashboard and activity | Not started |
| 5.1 | Automated tests | Not started |
| 5.2 | Security review and hardening | Not started |
| 5.3 | Deployment | Not started |

---

<!-- Session reports are appended below this line, newest last. -->

## Session 1.1 — Scaffold and design system

Status: DONE (build and lint pass; visual review in a browser still pending from you)

### Done
- `client/` scaffolded with Vite 8, React 19, TypeScript (strict), oxlint.
- Tailwind CSS v4 wired through `@tailwindcss/vite`.
- Design tokens in `client/src/index.css`: semantic colours (surface, text, border, accent, success/warning/danger/info), light on `:root`, dark under `.dark`. Exposed as Tailwind utilities via `@theme inline`.
- Base primitives in `client/src/components/ui/`: Button, Input, Textarea, Select, Field (label + hint + error), Card, Badge, Dialog (native `<dialog>`), Tooltip, EmptyState, Skeleton.
- `cn()` class helper in `client/src/utils/cn.ts`.
- Dev-only design page at `client/src/pages/DesignPage.tsx`, currently rendered by `App.tsx` (no router yet; Session 1.2 replaces it).
- Pipeline status list and label map in `client/src/features/pipeline/statusBadge.ts`.

### Verified
- `npm run build` (tsc -b + vite build) passes.
- `npx oxlint` exits 0.
- Compiled CSS contains the semantic tokens and the `.dark` variant.
- Not yet checked in a real browser.

### Still required in this session
- Browser check of light and dark themes on desktop and a 360 px width.

### Still required for the stage
- Routing and shell (1.2), placeholder data (1.3), remaining pages (1.4).
- Remove the `/design` route before deployment.

### Your action items
- Run `npm run dev` in `client/` and open the page; switch themes; report anything that looks wrong.
- **Your part:** implement `statusBadgeVariant` in `client/src/features/pipeline/statusBadge.ts`. It currently returns `neutral` for every status (marked TODO).

### Code to read
- `client/src/index.css` — the token table (light and dark) and the `@theme inline` mapping. Change colours here only.
- `client/src/components/ui/Field.tsx` — `controlBase` string, shared by all form controls.
- `client/src/components/ui/Dialog.tsx` — how the native `<dialog>` is synced with the `open` prop.
- `client/src/components/ui/Button.tsx` — variant and size maps.
- `client/src/features/pipeline/statusBadge.ts` — your TODO.

### Questions / decisions needed
- Do you want Inter (or another font) instead of the system font stack? Adding it means a font file or a web-font dependency, so I did not add it.
- Confirm the palette (indigo accent, stone neutrals) before 1.2.


## Session 1.2 — Application shell and routing

Status: DONE (build and lint pass; browser check pending from you)

### Done
- React Router (`react-router` 8) installed. Routes defined in `client/src/app/router.tsx`.
- Routes: `/login`, `/design` (outside the shell), and inside the shell: `/`, `/jobs`, `/jobs/:jobId`, `/companies`, `/companies/:companyId`, `/pipeline`, `/outreach`, `/resumes`, `/profile`, `/settings`, plus a 404 page.
- `AppShell` (`client/src/app/AppShell.tsx`): collapsible sidebar on desktop (state remembered in localStorage), drawer on mobile, top bar with search field, theme toggle, "Skip to content" link.
- `/` focuses the search field (ignored while typing in a field). Escape closes the mobile drawer.
- Navigation list in one place: `client/src/app/navigation.ts`.
- Theme: `ThemeProvider` (`client/src/app/ThemeProvider.tsx`) with three choices (light, dark, system), stored in localStorage. Context in `ThemeContext.ts`. Hook in `useTheme.ts`.
- `index.html` sets the theme before first paint (no flash).
- Route error page and 404 page. Route-level error boundary via `errorElement`.
- All feature pages are placeholders (`client/src/pages/placeholders.tsx`) using `PagePlaceholder`.
- `LoginPage` renders a disabled Google button (wired in 2.2).
- `App.tsx` removed; `main.tsx` renders the provider and router.

### Verified
- `npm run build` passes (strict TypeScript).
- `npx oxlint` exits 0 with no warnings.
- Not yet checked in a browser.

### Still required in this session
- Browser check: sidebar collapse, mobile drawer at 360 px, `/` shortcut, theme toggle and reload persistence, each route renders.

### Still required for the stage
- Placeholder content for Jobs and Companies (1.3); Dashboard, Pipeline, Outreach, Resumes, Profile, Settings (1.4).
- Route guard (2.2).

### Your action items
- Browser check as above. Report anything broken.
- Review `client/src/app/useTheme.ts`. The plan listed this hook as your part; I wrote it so the theme toggle works now. Rewrite it yourself if you want to practise, and tell me.

### Code to read
- `client/src/app/router.tsx` — every route in one list.
- `client/src/app/AppShell.tsx` — layout, drawer, keyboard shortcut (`useEffect` on `keydown`).
- `client/src/app/ThemeProvider.tsx` — how preference and OS setting become one `resolvedTheme`, and how the `dark` class is applied.
- `client/src/app/SidebarNav.tsx` — `NavLink` with active styling.
- `client/src/components/icons/Icon.tsx` — icon set; add icons here.

### Questions / decisions needed
- None blocking.

## Session 1.3 — Core pages with placeholder data

Status: DONE (build, lint and 10 unit tests pass; browser check pending from you)

### Done
- Jobs list (`client/src/pages/jobs/JobsPage.tsx`): filter bar (keyword, location, work style, role, minimum stipend, skill), job cards, bookmark toggle, pagination (8 per page), loading, empty and error states.
- Filters live in the URL query string, so a filtered view can be shared and survives reload. Changes replace history rather than stacking it.
- Job detail (`client/src/pages/jobs/JobDetailPage.tsx`): description, skills, stipend and key facts, apply link, source link, "Last verified", disabled "Add to pipeline" (Stage 4), match-score panel placeholder (Stage 2.5).
- Companies list (`client/src/pages/companies/CompaniesPage.tsx`): search (URL-backed), cards with stage, location, and open-role count.
- Company detail (`client/src/pages/companies/CompanyDetailPage.tsx`): about, open roles (reuses JobCard), contacts (primary marked), notes.
- Placeholder data in `client/src/mock/` (10 companies, 24 jobs, 7 contacts, 3 notes). Marked as temporary.
- Placeholder API in `client/src/features/jobs/api.ts` and `client/src/features/companies/api.ts`. Same function names and shapes as docs/API.md, with a fake delay. Stage 2 replaces the bodies only.
- Optimistic bookmark toggle (`useToggleBookmark`): flips immediately, rolls back on error, then refetches. Bookmarks are kept in localStorage via `mock/store.ts`.
- TanStack Query installed and provided in `main.tsx` (`client/src/lib/queryClient.ts`).
- Shared formatting in `client/src/utils/format.ts` (stipend, dates, labels).
- `Pagination` component in `client/src/components/ui/Pagination.tsx`.
- Vitest installed; `npm test` runs `src/**/*.test.ts`.

### Verified
- `npm run build` passes (strict TypeScript).
- `npx oxlint` exits 0.
- `npm test`: 10 tests pass in `client/src/features/jobs/filters.test.ts` (parse, serialise, round-trip, counting).
- Not yet checked in a browser.

### Known limitations (fine for placeholder data, fix in Stage 2)
- The stipend filter compares raw numbers across currencies. The mock mixes INR and EUR.
- The keyword field sends a request on each keystroke. The real API needs a debounce.
- Job and company IDs in the mock are hand-written; links are fictional.

### Still required in this session
- Browser check: filters update the URL and the list, pagination, bookmark toggles and survives reload, job and company detail pages, search on Companies, empty and loading states.

### Still required for the stage
- Dashboard, Pipeline, Outreach, Resumes, Profile, Settings (1.4).

### Your action items
- Browser check as above.
- **Your part:** review `client/src/features/jobs/filters.ts` (the URL-to-filters functions) and `filters.test.ts`. Try to break `parseJobFilters` with odd inputs (e.g. `?page=1e3`, `?stipend=1.5`) and tell me what you find.
- Decide whether the Jobs and Companies filter layout feels right at phone width.

### Code to read
- `client/src/features/jobs/filters.ts` — `parseJobFilters` and `toJobSearchParams`; the only logic the URL depends on.
- `client/src/features/jobs/api.ts` — `matchesFilters` (the filter rules) and `useToggleBookmark` (optimistic update pattern: `onMutate`, `onError`, `onSettled`).
- `client/src/features/jobs/JobFilterBar.tsx` — controls write to the URL; no local filter state.
- `client/src/features/jobs/JobCard.tsx` — reused on the company page.
- `client/src/pages/jobs/JobsPage.tsx` — the loading, error, empty, and list branches.

### Questions / decisions needed
- Confirm the stipend bands (₹10k–₹40k) in the filter; they are placeholders.

## Session 1.4 — Outreach, pipeline, dashboard, resumes, profile, settings

Status: DONE (build, lint and 19 unit tests pass; browser check pending). This completes Stage 1.

### Done
- **Pipeline** (`pages/pipeline/PipelinePage.tsx`): Kanban board with ten columns (`features/pipeline/PipelineBoard.tsx`). Cards drag between columns, and each card has a status select for keyboard and screen-reader users. Table view (`PipelineTable.tsx`) with search, status filter, follow-up-due filter, and sortable headers (`aria-sort`). The view is kept in the URL (`?view=table`). Moves are optimistic and roll back on failure (`features/pipeline/api.ts`).
- **Outreach** (`pages/outreach/OutreachPage.tsx`): draft list, a draft editor (`features/outreach/DraftEditor.tsx`) with subject, style, body, save-when-changed, a send confirmation dialog for email, copy and "mark as sent" for LinkedIn DMs, a warning for failed sends, and a per-company history. Regenerate is shown but disabled until Stage 3.2.
- **Dashboard** (`pages/dashboard/DashboardPage.tsx`): five stat cards, emails per week (8 weeks), pipeline funnel, recent activity, follow-ups due, and upcoming interviews. Numbers come from `buildDashboard()` in `features/dashboard/api.ts`.
- **Resumes** (`pages/resumes/ResumesPage.tsx`): upload drop area (disabled until Stage 2.3), version list with a primary badge, "Set as primary", and an editor (`features/resumes/ResumeEditor.tsx`) with a projects field array (add and remove).
- **Profile** (`pages/profile/ProfilePage.tsx`): form with React Hook Form and Zod (`features/profile/schema.ts`).
- **Settings** (`pages/settings/SettingsPage.tsx`): Gmail card (disabled until Stage 3.1), account placeholder, and a theme selector wired to the real theme provider.
- Shared pieces: `features/pipeline/rules.ts` (the follow-up rule), `features/outreach/labels.ts`, `utils/dates.ts`, `utils/lists.ts`.
- Placeholder pages removed: `pages/placeholders.tsx` and `components/layout/PagePlaceholder.tsx`.
- Added to the project: React Hook Form, Zod, and @hookform/resolvers (all on the approved list).

### Verified
- `npm run build` passes (strict TypeScript).
- `npx oxlint` exits 0.
- `npm test`: 19 tests pass. New: `features/profile/schema.test.ts` (Zod transforms and limits) and `features/dashboard/api.test.ts` (follow-up counts, weekly buckets, interviews).
- Not yet checked in a browser.

### Known limitations (placeholder behaviour)
- Mock mutations change in-memory data only. A reload restores the original placeholder data.
- "Send email" does not send anything. Stage 3.3 connects it to Gmail.
- Dates use UTC for "today" and week boundaries. Local-time handling comes with real data.

### Still required in this session
- Browser check of every page in both themes, at desktop and 360 px width. Focus on the Kanban drag, the table sort, the outreach send dialog, and the resume projects form.

### Still required for Stage 2
- Replace every `features/*/api.ts` body and delete `client/src/mock/`.
- Stage 2 adds the route guard and wires the Google sign-in button.

### Your action items
- Browser check of all pages (desktop and phone width) and both themes.
- **Your part:** review `client/src/features/profile/schema.ts`. Try entries it should reject (an extra comma, 'Backend,,fullstack', a six-role list, a stipend of 1e5) and tell me anything that slips through or gets a confusing message.
- Check the Kanban: drag a card to another column, then use the select on a card. Tell me which one you prefer.

### Code to read
- `client/src/pages/pipeline/PipelinePage.tsx` and `features/pipeline/PipelineBoard.tsx`: drag and drop (`onDragStart`, `onDragOver`, `onDrop`) and the keyboard alternative.
- `client/src/features/pipeline/api.ts` (`useMoveEntry`): the optimistic update and rollback pattern, the same as the bookmark toggle from Session 1.3.
- `client/src/features/resumes/ResumeEditor.tsx` (`useFieldArray`): add and remove project rows.
- `client/src/features/profile/schema.ts`: `z.input` versus `z.output` (strings in the form, numbers and arrays when saved).
- `client/src/features/dashboard/api.ts` (`buildDashboard`): how every dashboard number is derived. Stage 4.3 moves this to SQL.

### Questions / decisions needed
- Confirm the palette and typography are acceptable before Stage 2 starts (they can be changed later).

## Session 2.1 — Server foundation

Status: DONE (16 server tests, type check, lint, build and a live server check all pass)

### Done
- `server/` package: Express 5, TypeScript (strict, NodeNext), Vitest, Supertest, pino, helmet, Zod, Prisma 7.
- Environment config (`server/src/config/env.ts`): validated at startup. A missing or invalid setting stops the server and names the setting, for example `DATABASE_URL: Invalid input`.
- Error handling: `AppError` classes in `server/src/utils/errors.ts` (validation, unauthorised, forbidden, not found, conflict, external service). `errorHandler` turns them into the error envelope. Unexpected errors return a generic 500 and never leak the message or stack.
- Response envelope: `{ data, meta: { requestId } }` for success, `{ error: { code, message, details?, requestId } }` for errors (`server/src/utils/http.ts`).
- Request IDs (`X-Request-Id`) on every response and in every log line.
- Structured request logging (one line per request). Cookies and authorisation headers are redacted.
- Input validation middleware (`server/src/middleware/validate.ts`) for body, query and params, with one detail per problem.
- `GET /api/v1/health` (module under `server/src/modules/health/`, following the controller → service split).
- helmet security headers; JSON body limit of 100 KB; `X-Powered-By` removed.
- Graceful shutdown on SIGINT and SIGTERM (`server/src/server.ts`).
- Prisma 7 configured (`server/prisma/schema.prisma`, `server/prisma.config.ts`). The database connection works.
- Vite dev server now proxies `/api` to the Express server on port 4000 (`client/vite.config.ts`).
- Root `.gitignore` added: `node_modules`, `dist`, `.env` (only `.env.example` is tracked).

### Bug found and fixed in this session
- The request log recorded `path: "/"` for routed requests, because Express strips the mount prefix from `req.path`. Fixed by logging `req.originalUrl`. A test now guards it.

### Verified
- `npx vitest run`: 16 tests pass (health envelope, request IDs, security headers, 404, invalid JSON, body size limit, validation details, log path, error handler, env config).
- `npx tsc --noEmit` and the build pass. `npx oxlint` is clean.
- Live run: `GET /api/v1/health` returns 200 with the envelope; a malformed body returns `INVALID_JSON`; the server started with a missing `DATABASE_URL` refuses to start.
- `npx prisma validate` passes. `npx prisma migrate status` connects to `internship_dev`.

### Not done in this session (by plan)
- No Prisma migration yet. The first real table (User and Session) comes in Session 2.2, so an empty migration would only add noise.
- The Prisma client is not wired into the app yet. It comes with the first model.
- No database health check in `/health`. It can be added in 5.2 with the other hardening.

### Still required in this session
- Nothing.

### Still required for the stage
- 2.2: Google sign-in, sessions, first migration, route guard on the frontend.

### Your action items
- Run the server locally: `cd server && npm run dev`, then open `http://localhost:4000/api/v1/health`. Also run `cd client && npm run dev` and check that `http://localhost:5173/api/v1/health` returns the same JSON through the proxy.
- Local setup note: the database URL in `server/.env` uses your local macOS user (`rishu`) and the database `internship_dev`, which I created. If your local setup differs, change `DATABASE_URL` there, not in committed files.

### Code to read
- `server/src/app.ts`: the middleware order. Order matters; read the comment at the top.
- `server/src/middleware/errorHandler.ts`: how errors become responses, and why unexpected ones are hidden.
- `server/src/utils/errors.ts`: the error classes. Session 2.2 uses `UnauthorizedError`.
- `server/src/middleware/validate.ts`: why query and params go into `res.locals`, not `req`.
- `server/src/config/env.ts`: startup configuration with Zod.
- `server/src/server.ts`: graceful shutdown.

### Questions / decisions needed
- None blocking. Stage 2.2 needs the Google OAuth client ID and secret in `server/.env` (never pasted in chat).

## Session 2.2 — Authentication

Status: DONE in code, 44 server tests and frontend checks pass. The live sign-in with Google is pending the OAuth credentials (see `docs/GOOGLE_OAUTH_SETUP.md`).

### Done
- Database: first migration (`init_auth`) creates `User` and `Session`. Sessions store only a SHA-256 hash of the cookie token.
- Google sign-in (authorization code flow with PKCE, identity scopes only): `server/src/integrations/google/oauth.ts`. The ID token is verified (signature, audience, expiry) before anything is trusted.
- Sign-in rules in `server/src/modules/auth/auth.service.ts`:
  - Only emails in `ALLOWED_EMAILS` may sign in.
  - Unverified Google emails are refused.
  - One user record per Google account, updated on each sign-in.
  - Sessions last 14 days and can be revoked on sign-out.
- Endpoints: `GET /api/v1/auth/google/login`, `GET /api/v1/auth/google/callback`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`.
- Cookies: session cookie `sid` (HttpOnly, SameSite=Lax, Secure in production). The OAuth state cookie is single-use and lasts 10 minutes.
- Origin check on every state-changing API request (second CSRF layer).
- Frontend: route guard (`client/src/app/RequireAuth.tsx`) protects every page inside the app. The login page shows friendly messages for each failure. Settings shows the signed-in user and a working sign-out, which clears the cached data.
- Google sign-in not configured yet: login answers 503 and the rest of the app still runs.

### Decision
- A failed sign-in (not allowed, cancelled, expired) redirects to `/login?error=…` instead of returning a 403. A browser cannot show a JSON error from a redirect, so the login page shows the message.

### Verified
- `npx vitest run` in `server/`: 44 pass. Includes the sign-in rules against the real test database, the full login → callback → me → logout flow (with a fake Google), the state-mismatch case, the non-allowed case, origin refusal, and PKCE against the RFC 7636 test vector.
- Type checks, builds and lint pass for server and client. Frontend tests pass.
- Live (no credentials yet): `/api/v1/auth/me` answers 401, `/google/login` answers 503, and both work through the frontend proxy.

### Still required in this session
- Live sign-in with your Google account (needs the credentials).
- Browser check of the guard: signed out, you are sent to `/login`; signed in, you can open every page; sign-out returns you to `/login`.

### Your action items
- Create the Google OAuth client and fill in `server/.env`. Follow `docs/GOOGLE_OAUTH_SETUP.md`. Keep the client secret out of chat.
- Restart the server after editing `.env`.
- Test a sign-in with your account. Tell me the result, including any error message you see.
- Review `server/src/modules/auth/auth.service.ts`. It holds the sign-in rules and session handling, and it is the part worth reading closely.

### Code to read
- `server/src/modules/auth/auth.service.ts`: sign-in rules and session handling.
- `server/src/modules/auth/auth.controller.ts`: the four endpoints and why failures redirect.
- `server/src/integrations/google/oauth.ts`: the Google call, with PKCE and ID-token checks.
- `server/src/middleware/originCheck.ts` and `server/src/modules/auth/auth.middleware.ts`: the two access checks.
- `client/src/app/RequireAuth.tsx`: the route guard.
- `server/prisma/migrations/`: the first migration, in plain SQL.

### Still required for the stage
- 2.3 profile and resumes (needs the Gemini key and storage decision).

## Session 2.3 — Profile and resumes

Status: PARTIAL. Backend and frontend wiring are done and verified locally. Two things are waiting: the Gemini key (AI extraction) and the storage decision (Supabase). The live Google sign-in is also still pending, so the verification used a temporary local session.

### Done
- Database: `Profile`, `Resume`, `Skill`, `ResumeSkill`, `ResumeProject`. Migration `resumes_and_profile` includes the hand-written partial unique index that allows only one primary resume per user.
- Upload: PDF only. Checked by the file's own bytes (`%PDF-`), not the name. Max 5 MB.
- Text is read from the PDF (text layer only; scanned PDFs come back empty and are marked FAILED).
- AI extraction (skills and projects) through Gemini, with a schema check on the output. Without a key, uploads are saved and marked SKIPPED, and the sections are filled in by hand.
- Endpoints: `GET/PUT /profile`; `GET/POST /resumes`; `GET/PATCH/DELETE /resumes/:id`; `POST /resumes/:id/primary`; `POST /resumes/:id/reparse`; `GET /resumes/:id/file`.
- Primary swap runs in one transaction. Two requests racing are tested: the result has exactly one primary, and the loser gets 409.
- Frontend: Profile page uses the real API. Resumes page has a real upload form, status messages, Open PDF, Set as primary and Delete. The mock data is no longer used by these two pages.

### Decisions (different from the plan)
- The PDF is streamed through the authenticated `/resumes/:id/file` endpoint, not a signed URL. Signed URLs come with Supabase storage.
- Local-disk storage in development (`server/uploads/`, git-ignored). The storage interface is ready to swap.
- Skills are plain names shared through a `Skill` table (matched case-insensitively). The curated vocabulary and aliases are deferred.
- Experience and education tables are deferred: the frontend does not show them yet.
- Rate limiting on reparse is deferred.

### Verified
- Server: 60 tests pass, including profile validation, upload rules, PDF text read, AI-off path, PATCH, file download, ownership (another user gets 404), delete, and the 2-request primary race.
- Live server, real PDF generated on macOS: upload 201, text stored (105 characters), PDF download with `private, no-store`, a fake PDF renamed `.pdf` rejected, cross-origin write 403, primary swap 200, delete 200, profile save 200.
- Frontend: build, lint and 19 tests pass.
- Not verified: real Gemini extraction (no key yet). The fake extractor covers the code path, but the model name `gemini-2.5-flash` and its output still need a live check.

### Still required in this session
- Gemini key: put `GEMINI_API_KEY` in `server/.env`, then upload a PDF and check that skills and projects appear. Check the model name at the same time.
- Storage decision: keep local disk for development, or move to Supabase Storage. Needed before deployment (Stage 5).
- Browser check of the Profile and Resumes pages (after Google sign-in works, or with a session).

### Your action items
- Send the Gemini key when ready. Put it in `server/.env` yourself, not in chat.
- Decide on the storage option above.
- Review the primary-swap transaction: `server/src/modules/resumes/resumes.repository.ts` (`setPrimary`). This was your part in the plan. I wrote a first version so the session could finish, so please review it and rewrite it if you want.

### Code to read
- `server/src/modules/resumes/resumes.service.ts`: upload, extraction failure paths and the rules for each status.
- `server/src/modules/resumes/resumes.repository.ts`: the primary swap, and why the partial index is in the migration.
- `server/prisma/migrations/20261219161814_resumes_and_profile/migration.sql`: the hand-written index.
- `server/src/modules/resumes/resumes.upload.ts` and `pdf.ts`: file checks.
- `server/src/integrations/gemini/resumeExtractor.ts`: prompt v1 and output checks.
- `client/src/pages/resumes/ResumesPage.tsx` and `client/src/features/resumes/api.ts`.

### Still required for the stage
- 2.4 Companies and contacts (no external keys needed).

## Session 2.4 — Companies and contacts

Status: DONE, except open-role counts and company job lists (they wait for jobs in 2.5).

### Done
- Tables: `Company`, `Contact`, `Note`. Hand-written partial unique indexes: one company per website domain per user; one primary contact per company.
- Duplicate check on normalised name ("Acme Inc." = "Acme") or website domain. Returns 409 `DUPLICATE_COMPANY` with the existing company's ID in `details`.
- Endpoints: `GET/POST /companies` (search with `q`, filters `stage` and `industry`), `GET/PATCH/DELETE /companies/:id`, `GET/POST /companies/:id/contacts`, `PATCH/DELETE /contacts/:id`, `GET/POST /companies/:id/notes`, `DELETE /notes/:id`.
- Making a contact primary clears the old one in one transaction. A race between two primaries is refused with 409.
- Notes can point at a contact of the same company only. Deleting a contact keeps its notes.
- Frontend: Companies and Company pages use the real API. Add-company, add-contact, make-primary, add-note and delete-note work.

### Decisions
- Deleting a company is allowed for now. Stage 3 (outbound messages) must block it, as planned in docs/API.md §15.
- Lists are not paginated yet (fine for a personal dataset).
- `normalizeCompanyName` is written with unit tests. It is the part you were going to write: please review `server/src/modules/companies/normalize.ts`.

### Verified
- Server: 84 tests pass, including duplicates by name and domain, race on the primary contact, ownership (another user gets 404), cascades, and note/contact rules.
- Live server with a temporary session: duplicate 409 with existing ID; primary contact swapped; note created; invalid website 400; missing Origin 403.
- Frontend: build, lint and 19 tests pass.

### Still required in this session
- Browser check of the Companies pages after sign-in.

### Your action items
- Review `server/src/modules/companies/normalize.ts` (your part).
- Decide whether company deletion should be blocked when messages exist (Stage 3 will need it).

### Code to read
- `server/src/modules/companies/companies.service.ts`: duplicate rules and primary-contact rules.
- `server/src/modules/companies/companies.repository.ts`: transactions for primary contacts.
- `server/prisma/migrations/*companies_contacts_notes/migration.sql`: partial unique indexes.
- `client/src/features/companies/CompanyForms.tsx`: forms and how duplicates link to the existing company.

### Still required for the stage
- 2.5 Jobs, bookmarks, CSV import, matching (no external keys needed).

## Session 2.5 — Jobs, bookmarks, CSV import, matching

Status: DONE, with two review items that were your part in the plan.

### Done
- Tables: `JobSource`, `JobPosting`, `JobSkill` (weight 1–3), `Bookmark`, `MatchResult` (saved scores), `IngestionRun` (table only, no adapters yet).
- Jobs API: list with filters (`q`, `location`, `remoteType`, `roleType`, `stipendMin`, `skill`, `status`, `companyId`, `bookmarked`) and page numbers; create, read, edit, delete; bookmark PUT/DELETE.
- CSV import with per-row errors (line numbers), dry run (`?dryRun=true`), and no duplicates on re-import. Re-importing updates the existing jobs.
- Duplicate key: company + title + location + apply link (`server/src/modules/jobs/dedupe.ts`). Creating a duplicate job gives 409 with the existing ID.
- Match score `weighted-v1`: skills 50%, role 20%, experience 15%, location 15%. Each score has a breakdown and a plain explanation. Scores are saved and reused until the job, resume or profile changes.
- Endpoints: `GET /jobs/:id/match?resumeId=`, `GET /matching/recommendations?resumeId=&limit=`.
- Frontend: Jobs list, job detail, company open roles use the real API. The match panel on the job page shows the score for your primary resume. The Jobs page has a CSV import card with "Check file" and "Import".

### Decisions (different from the plan)
- Jobs are owned by each user, like companies. A shared catalogue would need shared companies first.
- Lists use page numbers (the Jobs page already did). Cursor paging can come later if needed.
- Deleting a job is allowed. Blocking deletion while pipeline entries exist comes with Stage 4.
- A "recompute" endpoint is not built. Scores refresh automatically when their inputs change.
- Adding a job by hand takes only a company ID (no inline company creation yet).

### Verified
- Server: 118 tests pass. Includes duplicates, ownership, filters, paging, bookmarks, CSV rules (missing columns, dry run, bad rows, quoted cells, no duplicates on re-import), score breakdown and caching, and recommendations. A 500-job filtered list is asserted under 500 ms in the test.
- Live: dry run, real import, re-import (no duplicates), list, and bookmark all behaved as designed.
- Frontend: build, lint and 19 tests pass.
- Not verified live: the match score in the browser (needs a resume in your account).

### Your part (review items)
- `experienceFit` in `server/src/modules/matching/scorer.ts` is a placeholder: 1 year or less is 1.0, 2 years is 0.6, more is 0.3. Profiles don't store your own experience yet. Please decide the real rule.
- The hand-labelled check: label about 10 jobs yourself (fit: yes/no) and compare them with the scores.
- Review `normalizeDedupeKey` in `server/src/modules/jobs/dedupe.ts`.

### Code to read
- `server/src/modules/matching/scorer.ts`: the score, one pure function, easy to test.
- `server/src/modules/jobs/jobs.import.ts`: CSV rules and the import summary.
- `server/src/modules/jobs/jobs.service.ts`: list filters (`jobWhere`), duplicates, bookmarks.
- `server/src/modules/matching/matching.service.ts`: how saved scores are reused.
- `server/prisma/schema.prisma` (Jobs section) and the Jobs migration.

### Still required for the stage
- Browser check of Jobs, the CSV import, bookmarks and the match panel.
- Stage 2 is complete once that check passes. Then the mock folder can be removed from the jobs and companies features (pipeline, dashboard and outreach still use it until Stages 3–4).

## Startup ingestion (from docs/STARTUP_INGESTION_GUIDE.md)

Status: BUILT, dry run verified; not yet saved to the database by a real run.

### Done
- Adapters: YC directory mirror + public ATS boards (Greenhouse, Lever, Ashby) and Hacker News "Who is hiring?" (official Algolia API). LinkedIn is not used.
- Startup filter (age, team size, funding stage) and role filter, both with tests (127 server tests pass).
- Endpoints (signed-in only): `GET /ingestion/sources`, `GET /ingestion/runs`, `POST /ingestion/run` (with `dryRun`).
- Jobs page: "Sync startups" card.

### Verified
- Server checks and client build, lint and tests pass.
- Live dry run: YC-ATS fetched 189 roles, 157 passed the startup filter, 1 passed the role filter. HN fetched 136 comments, 4 passed the role filter.

### Review items
- The YC data comes from `yc-oss.github.io`, a community mirror, not from YC. Check its terms before relying on it.
- The watchlist board names are not verified (the guide asks for this).
- Ashby's endpoint shape is unverified.
- Role filter is strict: 1 role from 189 companies. Decide the rules.

### Fixes after the first dry run
- Role filter: now keeps all non-senior software, data and ML roles by default. The strict "junior / new grad / internship only" rule is an option (`earlyCareerOnly`). Sales, management and 4+ year roles are still dropped.
- Neon's job board is on Ashby (`neon`), not Greenhouse. The Greenhouse token returned 404.
- Companies found through the YC mirror: the job-board name is now tried on Ashby, then Greenhouse, then Lever. Before, only Ashby was tried.
- Dry run after the fixes (YC source): 190 roles fetched from 13 boards, 158 companies passed the startup filter, 74 roles passed the role filter.
- Still open: the YC data comes from a community mirror (`yc-oss.github.io`). Check its terms. Many of the 74 roles are mid-level, so use `earlyCareerOnly` if you want only entry-level roles.
