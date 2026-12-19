# Product Requirements Document: Internship Discovery & Outreach Platform

Status: Draft for approval (Phase 1). No implementation has started.
Owner: Rishu (single user). This is a personal learning project, not a commercial SaaS.

---

## 1. Problem and Goal

Finding an internship involves scattered sources, many companies with no advertised roles, decision-makers who are hard to find, and outreach that is easy to do badly and hard to track. Today this work lives in spreadsheets, browser tabs, and Gmail threads.

**Goal:** one personal workspace that holds the companies, people, jobs, resume versions, drafts, sent emails, and follow-ups in one place, and helps me send fewer but better-targeted messages.

**Secondary goal (equally important):** build the application so that I understand every layer well enough to build a similar full-stack app from scratch.

## 2. Users and Usage

- **Only user:** me. Authentication is still required (Google sign-in), because the app holds my Gmail access and personal data.
- **Usage pattern:** a few sessions per week. Mostly: review the dashboard, add or review companies, generate and edit an outreach draft, send, log replies, move pipeline cards.
- **Volume (design target):** up to ~2,000 jobs, ~500 companies, ~1,500 contacts, ~1,000 emails. Anything larger is not a requirement.

## 3. Goals and Non-Goals

### Goals (MVP)
1. Keep a database of companies, contacts, and jobs, with source URLs and last-verified timestamps.
2. Store and version resumes; extract text and structured data from PDFs; let me correct the extraction.
3. Score resume-to-job fit with a transparent, explainable algorithm.
4. Generate personalised cold email and LinkedIn DM drafts with AI, edit them, and send email from my Gmail.
5. Track every company through a pipeline with statuses, notes, dates, and history.
6. Show a dashboard with the numbers that matter: follow-ups due, emails sent, replies, interviews.

### Non-goals (explicitly out of scope)
- Commercial features: billing, multi-tenant organisations, team collaboration, public sign-up.
- Automated LinkedIn messaging, LinkedIn scraping, or any automation of LinkedIn accounts.
- Scraping job boards that prohibit it. Only sources whose terms allow the access method are used.
- Automatic bulk sending. Every outbound email is reviewed and sent by me, one at a time.
- Buying or scraping email addresses from third-party enrichment services (may be a later decision).
- Mobile apps. The UI is responsive, but not a native app.

## 4. Functional Requirements

Priority: **M** = MVP, **L** = later. IDs are stable so they can be referenced in milestones and tests.

### 4.1 Authentication and Account
- FR-A1 (M) Sign in with Google (OpenID Connect). Only my account is allowed (allow-list by email).
- FR-A2 (M) Server-side session with an httpOnly cookie. Logout invalidates the session.
- FR-A3 (M) Connect Gmail as a separate, explicit step that asks for the `gmail.send` scope. Disconnect revokes tokens.
- FR-A4 (L) Show Gmail connection status and last token refresh error in settings.

### 4.2 Profile and Resume Intelligence
- FR-R1 (M) Upload a PDF resume (max 5 MB). Reject non-PDF files by content, not just extension.
- FR-R2 (M) Extract text from the PDF.
- FR-R3 (M) Extract structured data: skills, projects, experience, education, contact details, using Gemini with a fixed JSON output schema validated by Zod.
- FR-R4 (M) Edit every extracted field before it is used for matching. Edits win over AI output.
- FR-R5 (M) Keep multiple resume versions (e.g., "Backend", "Full-stack"). Exactly one is marked primary.
- FR-R6 (M) Download or view the original PDF via a short-lived signed URL.
- FR-R7 (L) Diff two resume versions. Re-run extraction on demand.

### 4.3 Internship Discovery
- FR-J1 (M) Add a job manually (form) and import jobs from a CSV file.
- FR-J2 (M) Search and filter by text (title/company), location, remote type (remote / hybrid / on-site), role type, stipend range, experience range, and skills.
- FR-J3 (M) Bookmark a job; view bookmarks.
- FR-J4 (M) Duplicate detection: a job is a duplicate if it has the same source external ID, or the same normalised (company, title, location, apply URL) key.
- FR-J5 (M) Every job stores `sourceUrl`, `firstSeenAt`, `lastVerifiedAt`, and `status` (ACTIVE / CLOSED / UNKNOWN). Manual "mark verified" is allowed.
- FR-J6 (L) Source adapters that fetch from public, permitted job-board endpoints (e.g., Greenhouse/Lever public job-board APIs, where their terms allow). Each adapter is a separate module behind one interface. Run manually first; scheduled later.
- FR-J7 (L) Startup career-page adapter. Only add after checking the site's robots.txt and terms.

### 4.4 Company Explorer
- FR-C1 (M) Create, edit, delete, and list companies with: name, website, industry, description, stage, location, careers URL, LinkedIn company URL, notes.
- FR-C2 (M) Companies may exist with no open jobs.
- FR-C3 (M) Manage contacts per company: name, role/title, LinkedIn profile URL, email (manually entered, optional), notes. Mark one contact as "primary".
- FR-C4 (M) Duplicate company detection on website domain and normalised name.
- FR-C5 (L) Auto-fill company details from the company's public website (only public pages, no scraping of LinkedIn).

### 4.5 AI Matching Engine
- FR-M1 (M) Compute a 0–100 score for (resume version, job) pairs.
- FR-M2 (M) Score breakdown: skills overlap (weighted by how important the skill is in the job), role/title similarity, experience range fit, location/remote fit, stipend fit (informational). Each component is visible.
- FR-M3 (M) List matched skills and missing skills.
- FR-M4 (M) Plain-language explanation of the score, generated from the breakdown (template-based, not AI, in the MVP).
- FR-M5 (M) Recommendations list: jobs sorted by score for my primary resume.
- FR-M6 (L) Semantic matching with embeddings. Only if the weighted algorithm is shown to miss obvious matches.
- FR-M7 (M) Matching is recomputed when a job or resume changes. Stored results record the algorithm version.

### 4.6 Personalised Outreach Engine
- FR-O1 (M) Select a company and a contact. Generate an email or LinkedIn DM draft.
- FR-O2 (M) The generation input includes: company description and industry, optional job, selected resume projects and skills, my profile headline, and the chosen style.
- FR-O3 (M) Styles: concise, formal, enthusiastic, technical. Tone is a parameter, not a separate prompt per user.
- FR-O4 (M) Edit subject and body before sending. Regenerate is allowed; each generation is stored, not overwritten.
- FR-O5 (M) Reusable email templates with placeholders (e.g., `{{company}}`, `{{contactName}}`, `{{project}}`). AI drafts may start from a template.
- FR-O6 (M) Send an email via Gmail API from my account, with an explicit confirm step. Store the Gmail message ID and thread ID.
- FR-O7 (M) Store full communication history per company and per contact (outbound and inbound).
- FR-O8 (M) Reply tracking: a "Sync replies" action checks the stored threads for new inbound messages and marks the pipeline as "Replied". Requires `gmail.readonly` (see Section 8, risk R3). If that scope is not approved, this feature is deferred and replies are logged by hand.
- FR-O9 (M) LinkedIn DM: generate a draft, copy it, and open the stored profile URL in a new tab. Nothing is sent by the app. The user marks it as sent manually.
- FR-O10 (L) Gemini-suggested follow-up email based on the thread.

### 4.7 Outreach and Application CRM
- FR-P1 (M) Pipeline statuses: DISCOVERED, SHORTLISTED, CONTACT_IDENTIFIED, EMAIL_DRAFTED, CONTACTED, REPLIED, FOLLOW_UP_REQUIRED, INTERVIEW_SCHEDULED, REJECTED, CLOSED.
- FR-P2 (M) Each pipeline entry is one company (optionally linked to a job). It has: status, notes, last contacted date, next follow-up date, interview date (if scheduled), and status history.
- FR-P3 (M) Status can be changed manually. Changing a status writes a history row.
- FR-P4 (M) Kanban board: one column per status, drag a card to change status, click a card for details.
- FR-P5 (M) Table view with sorting and filtering as the simpler alternative (also needed for mobile).
- FR-P6 (M) Setting a next follow-up date puts the entry on the "Due" list when that date passes.

### 4.8 Dashboard
- FR-D1 (M) Counts: shortlisted companies, emails sent (this week / total), replies received, follow-ups due today or overdue, upcoming interviews.
- FR-D2 (M) Recent activity feed (last 20 events: status changes, emails sent, replies, new jobs, resume uploads).
- FR-D3 (M) Simple analytics: funnel counts per status; emails sent per week (last 8 weeks).
- FR-D4 (L) Charts beyond one simple bar chart.

### 4.9 Cross-cutting
- FR-X1 (M) Light and dark theme, following the OS by default, with a manual toggle.
- FR-X2 (M) Keyboard shortcut for search (`/` or `Cmd/Ctrl+K`). Command palette is L.
- FR-X3 (L) Export pipeline and communication history to CSV.
- FR-X4 (M) Every mutation is logged on the server with the request ID and user ID (no secrets, no email bodies in logs).

## 5. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Security | No Gmail password is stored. OAuth tokens never reach the browser. Refresh tokens are encrypted at rest (AES-256-GCM). All secrets come from environment variables; none in git. Every query is scoped by `userId`. Input validated with Zod at every API boundary. Security headers via `helmet`-style defaults. CSRF mitigated with `SameSite` cookies plus an Origin check on state-changing requests. |
| Privacy | Resume text and email bodies are sent to Gemini only when I trigger an AI feature. Nothing is used for training by the app itself; check the Gemini API terms for the paid/free tier I choose. Personal data never appears in logs or URLs. |
| Reliability | Gmail send is idempotent from the UI's perspective: a draft can only move to SENT once; a retry after a network error checks the Gmail sent state before resending. Failed external calls return a clear error and leave data unchanged. |
| Performance | Dashboard and pipeline pages respond in < 500 ms at the design volume (server time). Job search is paginated (default 25). Indexes exist for every filter used in the UI. |
| Maintainability | Modular monolith with clear layers (routes → controllers → services → repositories). Business logic has no Express or Prisma imports in the service layer where practical. Typed end to end (TypeScript strict mode). Versioned API (`/api/v1`). |
| Observability | Structured JSON logs with request ID. A `/health` endpoint. Error responses use one consistent shape. |
| Testing | Unit tests for the matching algorithm, validators, and status-transition rules. Integration tests for auth-protected routes against a test database. Manual test checklist for the OAuth and Gmail flows. |
| Accessibility | Keyboard navigable, visible focus states, labels on all form fields, colour contrast meets WCAG AA in both themes. |
| Responsiveness | Usable from 360 px width up. Kanban scrolls horizontally on small screens. |
| Cost | Target: free or near-free tiers. Expected monthly cost near zero except the hosting plan of the backend (see Architecture). |

## 6. MVP Scope

Included in MVP (all items marked M above), grouped:

1. Google sign-in, sessions, Gmail connection (send), disconnect.
2. Resume upload, text extraction, AI structured extraction, manual correction, versions, primary resume.
3. Companies, contacts, manual jobs, CSV job import, job filters, bookmarks, duplicate detection.
4. Weighted matching with breakdown and explanations; recommendations list.
5. Email/LinkedIn DM drafts with styles, templates, editing, regeneration, stored history, Gmail send with confirm.
6. Pipeline with statuses, notes, dates, history; Kanban and table views; follow-up due list.
7. Dashboard counts, activity feed, funnel, weekly sent chart.
8. Reply sync (only if `gmail.readonly` is approved; otherwise manual logging).
9. Light/dark theme, responsive layout, search shortcut.

## 7. Future Enhancements (not MVP)

- Automated job-source adapters and scheduled ingestion (FR-J6, FR-J7).
- Company auto-enrichment from public pages (FR-C5).
- Embeddings-based semantic matching (FR-M6).
- Gmail push notifications for replies, follow-up email suggestions (FR-O10).
- CSV export, command palette, richer analytics, resume diff (FR-X3, FR-X4 extras, FR-R7).

## 8. Unnecessary Features and Simpler Alternatives

Decisions made to keep the project small. Each can be revisited later with a concrete reason.

| Idea | Simpler alternative chosen | Reason |
|---|---|---|
| Scrape job boards automatically | Manual entry + CSV import first; public-API adapters later | Scraping has legal/ToS risk and is brittle. Manual entry is also the only source that works for companies with no posted roles. |
| Embeddings / vector DB for matching | Weighted skill and rule-based scoring | Transparent and explainable; no extra infrastructure; easy to test. |
| Real-time reply detection (Gmail Pub/Sub) | "Sync replies" button that checks stored threads | Pub/Sub needs a public webhook, extra GCP setup, and a worker-like process. The button is enough for a personal tool. |
| Background job queue + Redis | Run work inside the request, or on a schedule later | No requirement yet justifies a queue. Revisit when scheduled ingestion is built. |
| Contact enrichment (finding emails) | Manual contact entry | Enrichment APIs cost money and their data is often wrong. Manual entry is accurate and keeps me in control. |
| Multi-user roles and permissions | Single owner; every row still has `userId` | Keeps authorisation honest without building org/roles. |
| Zustand for all state | TanStack Query for server state; Zustand only for UI prefs (theme, filters) if needed | Server state is the majority of the app; Query handles caching and invalidation. |
| Full drag-and-drop library | Native HTML5 drag-and-drop first; `@dnd-kit` only if it is too hard to get right | Fewer dependencies; learning value in doing it once. |
| Charts library | Table and CSS bar chart for the weekly count | One simple chart does not justify a charting dependency. |
| Real-time updates (WebSockets) | Refetch on window focus and after mutations | Single user; there is no concurrent editing. |
| Auto-sending scheduled emails | Confirm-before-send, one at a time | Protects reputation and my own judgement; avoids spam-like behaviour. |

## 9. Ethical and Compliance Constraints

- **Gmail API:** Use only the scopes needed. Follow Google API Services User Data Policy, including limited-use rules for restricted scopes. The app only reads threads it has sent or that reply to them.
- **Cold outreach:** Sender identity is real. No fabricated claims about the company or projects; the AI prompt must only use facts provided in the input. Each email is reviewed and sent manually.
- **Job sources:** Only sources whose terms permit the access method. Each adapter documents its source and terms.
- **LinkedIn:** No automation, no scraping. The app stores URLs and drafts text. The user copies and sends it personally.
- **Data:** Resumes and personal data stay in my database and storage bucket. Deleting a resume or an account deletes the stored file and related rows.

## 10. Open Questions

These do not block Milestones 0–2. They must be answered before the stated milestone.

1. **Google Cloud project and OAuth client:** Do you have one, or should I walk you through creating it in M2? (Needed for M2.)
2. **Gmail scopes:** Are you comfortable requesting `gmail.readonly` for reply sync? If not, reply tracking becomes manual. (Needed for M7.)
3. **Gemini API key and tier:** Free or paid tier? Free tier has rate limits and may use data to improve products, so a paid key is safer for resumes. (Needed for M4.)
4. **Hosting accounts:** Vercel, Render (or Railway), and Supabase (or Neon) accounts ready? Free tiers may sleep. (Needed for M9.)
5. **Job sources to start with:** Which companies or boards do you target first? This decides the first adapter (M6, later).
6. **Email signature and sender name:** How should outreach emails sign off? (Needed for M7.)

## 11. Success Criteria

- I can take a company from "discovered" to "contacted" to "follow-up due" in the UI without using a spreadsheet.
- A generated draft uses only facts from my resume and the company record, and I can edit it before sending.
- Each match score can be explained from its breakdown in under 30 seconds of reading.
- I can explain, without notes, how a request travels from the browser through the API to the database, and how the Gmail token is stored and used.
