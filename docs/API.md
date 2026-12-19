# API Design

Status: Proposed (Phase 1). Source of truth for endpoints once implemented. Shapes are described, not final TypeScript; Zod schemas will be written per module in the milestone that implements them.

---

## 1. Conventions

- **Base URL:** `/api/v1`. In production the browser calls `https://<vercel-domain>/api/v1/...`, which Vercel rewrites to the backend (see ARCHITECTURE §10).
- **Format:** JSON in and out, except file upload (`multipart/form-data`) and CSV import (`text/csv` body or multipart).
- **Auth:** session cookie `sid` (httpOnly). Endpoints marked 🔒 require it.
- **CSRF:** state-changing requests (POST, PUT, PATCH, DELETE) must send an `Origin` header matching the frontend origin. Requests failing this get 403 `FORBIDDEN_ORIGIN`.
- **IDs:** UUID strings.
- **Dates:** timestamps are ISO 8601 UTC (`2026-12-19T10:00:00.000Z`); calendar dates are `YYYY-MM-DD`.

### 1.1 Success envelope

```json
{ "data": { ... }, "meta": { "requestId": "req_01H..." } }
```

Lists:

```json
{
  "data": [ ... ],
  "meta": {
    "requestId": "req_01H...",
    "pagination": { "limit": 25, "nextCursor": "eyJpZCI6Ii4uLiJ9" }
  }
}
```

### 1.2 Error envelope

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "One or more fields are invalid.",
    "details": [ { "path": "stipendMin", "message": "Must be a non-negative integer" } ],
    "requestId": "req_01H..."
  }
}
```

| HTTP | `code` examples | When |
|---|---|---|
| 400 | `VALIDATION_FAILED`, `INVALID_JSON` | Input fails Zod validation |
| 401 | `UNAUTHENTICATED` | No or expired session |
| 403 | `FORBIDDEN_ORIGIN`, `EMAIL_NOT_ALLOWED` | Origin check or allow-list failure |
| 404 | `NOT_FOUND` | Missing or belongs to another user (same response, on purpose) |
| 409 | `CONFLICT`, `DUPLICATE_COMPANY`, `ALREADY_SENT` | Uniqueness or state conflict |
| 413 | `FILE_TOO_LARGE` | Upload over 5 MB |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Not a PDF |
| 422 | `INVALID_TRANSITION` | Pipeline transition not allowed |
| 429 | `RATE_LIMITED` | Auth or AI endpoint throttled |
| 502 | `EXTERNAL_SERVICE_ERROR` | Google or Gemini failed; safe message only |
| 500 | `INTERNAL_ERROR` | Anything else; no details exposed |

### 1.3 Pagination and filtering
- Cursor pagination: `?limit=25&cursor=...`. `limit` max 100.
- Sorting: `?sort=createdAt:desc` (allow-listed fields only).
- Filters are explicit query parameters, validated per endpoint.

---

## 2. Health

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | no | Liveness: returns `{ status: "ok", version }`. Used by Render and for manual checks. |

---

## 3. Auth

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/auth/google/login` | no | Start sign-in. Sets `state` and PKCE cookies, redirects to Google. Optional `?next=/pipeline` (allow-listed paths only). |
| GET | `/auth/google/callback` | no | Google redirects here. Verifies state, exchanges code, verifies ID token, checks allow-list, creates session, sets `sid`, redirects to frontend. |
| GET | `/auth/me` | 🔒 | Current user: `{ id, email, name, avatarUrl, gmail: { connected, email } }`. Returns 401 if not signed in; the frontend uses this as its "am I logged in" check. |
| POST | `/auth/logout` | 🔒 | Deletes the session row, clears `sid`. |

Example `GET /auth/me` response:

```json
{
  "data": {
    "id": "7c1f…",
    "email": "you@example.com",
    "name": "Rishu",
    "avatarUrl": "https://…",
    "gmail": { "connected": true, "email": "you@example.com", "scopes": ["gmail.send"] }
  }
}
```

The email in this example is a placeholder. Never return refresh tokens or access tokens from any endpoint.

---

## 4. Gmail Integration

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/integrations/google/gmail/connect` | 🔒 | Redirects to Google for incremental consent (`gmail.send`; plus `gmail.readonly` if enabled). Sets a `state` cookie with purpose `gmail`. |
| GET | `/integrations/google/gmail/callback` | 🔒 | Verifies state and purpose, exchanges code, stores encrypted refresh token in `GoogleAccount`, redirects to Settings. |
| DELETE | `/integrations/google/gmail` | 🔒 | Revokes the token at Google, clears stored token, marks disconnected. |
| GET | `/integrations/google/status` | 🔒 | `{ connected, email, scopes, lastError }`. No token values. |

---

## 5. Profile and Skills

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/profile` | 🔒 | Profile incl. skill list (`[{ skillId, name, level }]`). |
| PUT | `/profile` | 🔒 | Replace editable profile fields (headline, location, preferences). |
| PUT | `/profile/skills` | 🔒 | Replace the full skill list `[{ skillId, level }]`. Full replacement keeps the client simple. |
| GET | `/skills?q=post&limit=10` | 🔒 | Autocomplete on the skill vocabulary (aliases resolved). |

---

## 6. Resumes

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/resumes` | 🔒 | List versions (summary: id, label, isPrimary, parseStatus, updatedAt). |
| POST | `/resumes` | 🔒 | Upload PDF (`multipart/form-data`: `file`, `label`). Returns 201 with the resume and parse status. |
| GET | `/resumes/:id` | 🔒 | Full resume: details, skills, experience, projects, education. |
| PATCH | `/resumes/:id` | 🔒 | Edit label or any extracted section. Marks edited fields as `isEdited`. |
| POST | `/resumes/:id/reparse` | 🔒 | Re-run AI extraction on `rawText`. Rate-limited. |
| POST | `/resumes/:id/primary` | 🔒 | Make this the primary resume (transactional swap). |
| GET | `/resumes/:id/file` | 🔒 | Returns `{ url, expiresAt }`: a signed URL for the PDF valid ~5 minutes. (The file is never streamed through a public path.) |
| DELETE | `/resumes/:id` | 🔒 | Deletes row, related rows and storage object. Drafts that used it keep their input snapshot; their `resumeId` is set to null. |

Example: `PATCH /resumes/:id`

```json
{
  "label": "Backend 2026",
  "skills": [ { "skillId": "…", "source": "MANUAL" } ],
  "projects": [
    { "name": "Realtime chat", "description": "WebSocket service…", "technologies": ["Node.js", "Redis"], "url": null, "sortOrder": 0 }
  ]
}
```

Full-section replacement (`projects`, `experience`, `education`) is used for simplicity; the server diffs in a transaction.

---

## 7. Jobs and Job Sources

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/jobs` | 🔒 | Search and filter. Query params: `q`, `location`, `remoteType`, `employmentType`, `roleType`, `stipendMin`, `stipendMax`, `experienceMax`, `skillId` (repeatable), `status`, `bookmarked=true`, `limit`, `cursor`, `sort`. |
| POST | `/jobs` | 🔒 | Create a job manually. Requires `companyId` or inline `company` (creates company if new). Duplicate check on dedupeKey → 409 with existing ID. |
| GET | `/jobs/:id` | 🔒 | Job detail with skills (`[{ skillId, name, weight }]`), company summary, bookmark flag. |
| PATCH | `/jobs/:id` | 🔒 | Edit fields. `lastVerifiedAt` can be set via `{ "markVerified": true }`. |
| DELETE | `/jobs/:id` | 🔒 | Delete. Blocked (409) if referenced by a pipeline entry with status beyond DISCOVERED; use `status: CLOSED` instead. |
| POST | `/jobs/import` | 🔒 | CSV import (`multipart/form-data`, file field `file`). Returns a summary: `{ created, updated, skipped, errors: [{ row, message }] }`. Dry-run with `?dryRun=true`. |
| PUT | `/jobs/:id/bookmark` | 🔒 | Bookmark (idempotent). |
| DELETE | `/jobs/:id/bookmark` | 🔒 | Remove bookmark (idempotent). |
| GET | `/job-sources` | 🔒 | List sources and their last run. |
| POST | `/job-sources/:id/runs` | 🔒 | Trigger an ingestion run for an adapter (added in the discovery milestone, later). Returns the `IngestionRun`. |

Example `GET /jobs?remoteType=REMOTE&stipendMin=20000&skillId=…&limit=25`

```json
{
  "data": [
    {
      "id": "…",
      "title": "Backend Intern",
      "company": { "id": "…", "name": "Example Labs" },
      "location": "Remote (India)",
      "remoteType": "REMOTE",
      "stipend": { "min": 20000, "max": 30000, "currency": "INR" },
      "status": "ACTIVE",
      "bookmarked": false,
      "lastVerifiedAt": "2026-12-01T09:00:00.000Z",
      "applyUrl": "https://…"
    }
  ],
  "meta": { "requestId": "…", "pagination": { "limit": 25, "nextCursor": null } }
}
```

Company names, locations and URLs in this example are placeholders.

---

## 8. Matching

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/jobs/:id/match?resumeId=…` | 🔒 | Match for one job and one resume. Computes and caches if missing or stale. Returns `{ score, breakdown, matchedSkills, missingSkills, explanation, algorithmVersion }`. |
| GET | `/matching/recommendations?resumeId=…&limit=25` | 🔒 | Jobs ranked by score for the resume (defaults to primary). Only ACTIVE jobs. |
| POST | `/matching/recompute` | 🔒 | Force recalculation for the user's resumes and active jobs. Rate-limited. Returns a count. |

Example breakdown in the match response:

```json
{
  "data": {
    "score": 72,
    "breakdown": {
      "skills":     { "score": 0.80, "weight": 0.50 },
      "role":       { "score": 0.60, "weight": 0.20 },
      "experience": { "score": 1.00, "weight": 0.15 },
      "location":   { "score": 1.00, "weight": 0.15 }
    },
    "matchedSkills": ["TypeScript", "PostgreSQL"],
    "missingSkills": ["Kubernetes"],
    "explanation": "Strong skill overlap (4 of 5 required skills). Missing: Kubernetes.",
    "algorithmVersion": "weighted-v1"
  }
}
```

Weights in the example are illustrative; the actual values are set in M5 and tested.

---

## 9. Companies and Contacts

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/companies` | 🔒 | List with filters `q`, `stage`, `industry`, `hasOpenJobs`, plus pagination. |
| POST | `/companies` | 🔒 | Create. Duplicate by domain or normalised name → 409 `DUPLICATE_COMPANY` with `details.existingId`. |
| GET | `/companies/:id` | 🔒 | Company with contacts, pipeline entry summary, open jobs count. |
| PATCH | `/companies/:id` | 🔒 | Update fields. |
| DELETE | `/companies/:id` | 🔒 | Delete company. Blocked with 409 `CONFLICT` if it has outbound messages; use archive instead (see §15, decision 3). Contacts, notes and unsent drafts cascade. |
| GET | `/companies/:id/contacts` | 🔒 | List contacts. |
| POST | `/companies/:id/contacts` | 🔒 | Add contact. |
| PATCH | `/contacts/:id` | 🔒 | Edit contact; `{ "isPrimary": true }` swaps primary transactionally. |
| DELETE | `/contacts/:id` | 🔒 | Delete contact (drafts and messages keep history with `contactId` set null). |
| GET | `/companies/:id/notes` | 🔒 | Notes, newest first. |
| POST | `/companies/:id/notes` | 🔒 | Add note `{ body, contactId? }`. |
| DELETE | `/notes/:id` | 🔒 | Delete a note. |

---

## 10. Outreach

### 10.1 Templates

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/outreach/templates?channel=EMAIL` | 🔒 | List templates. |
| POST | `/outreach/templates` | 🔒 | Create `{ name, style, channel, subjectTemplate?, bodyTemplate }`. Placeholders validated against an allow-list (`{{company}}`, `{{contactName}}`, `{{project}}`, `{{role}}`). |
| PATCH | `/outreach/templates/:id` | 🔒 | Update. |
| DELETE | `/outreach/templates/:id` | 🔒 | Delete. |

### 10.2 Drafts

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/outreach/drafts/generate` | 🔒 | AI-generate a draft. Body below. Rate-limited. Returns the stored draft. Nothing is sent. |
| GET | `/outreach/drafts?companyId=…&status=DRAFT` | 🔒 | List drafts. |
| GET | `/outreach/drafts/:id` | 🔒 | Draft detail. |
| PATCH | `/outreach/drafts/:id` | 🔒 | Edit `subject`, `body`. Only allowed while status is DRAFT (409 otherwise). |
| DELETE | `/outreach/drafts/:id` | 🔒 | Discard (sets status DISCARDED; keeps row for history). |
| POST | `/outreach/drafts/:id/send` | 🔒 | Send via Gmail. Requires body `{ "confirm": true }`. Idempotent per draft (see below). |
| POST | `/outreach/drafts/:id/mark-sent` | 🔒 | For LinkedIn DMs: record that I sent it manually. Creates an OUTBOUND message with channel LINKEDIN_DM. |

Generate request:

```json
{
  "companyId": "…",
  "contactId": "…",
  "jobPostingId": null,
  "resumeId": "…",
  "channel": "EMAIL",
  "style": "CONCISE",
  "templateId": null,
  "focus": { "projectIds": ["…"], "skillIds": ["…"] }
}
```

Generate response (201):

```json
{
  "data": {
    "id": "…",
    "status": "DRAFT",
    "channel": "EMAIL",
    "style": "CONCISE",
    "subject": "Question about Acme's realtime sync",
    "body": "Hi Priya, …",
    "generatedBy": "gemini-…",
    "promptVersion": "outreach-v1",
    "createdAt": "…"
  }
}
```

Send behaviour:
- Server sets status to `SENDING` only if it is currently `DRAFT` (conditional update). Otherwise 409 `ALREADY_SENT` or `CONFLICT`.
- On success: 200 with the created `OutreachMessage`; draft `SENT`; pipeline updated.
- On Google failure before sending: draft back to `DRAFT`, 502 `EXTERNAL_SERVICE_ERROR`.
- On ambiguous failure (timeout after send may have happened): draft `SEND_FAILED` with `sendError` "Check Gmail Sent before retrying"; 502. Retry is blocked until the user marks it resolved (`POST /outreach/drafts/:id/resolve` with `{ "action": "mark-sent" | "retry" }`). (Resolve endpoint added to the table below.)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/outreach/drafts/:id/resolve` | 🔒 | Resolve a `SEND_FAILED` draft: `mark-sent` (I checked Gmail) or `retry`. |

### 10.3 Messages (communication history)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/outreach/messages?companyId=…` | 🔒 | Timeline, newest first, paginated. |
| GET | `/outreach/messages/:id` | 🔒 | Single message body. |
| POST | `/outreach/messages/sync` | 🔒 | Reply sync for the last 30 days of outbound threads. Returns `{ checkedThreads, newInbound }`. Only available when `gmail.readonly` is granted; otherwise 403 `SCOPE_NOT_GRANTED`. |
| POST | `/outreach/messages` | 🔒 | Manually log an inbound reply or other message `{ companyId, contactId?, direction, channel, subject?, bodyText, occurredAt }`. |

---

## 11. Pipeline (CRM)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/pipeline?view=board` | 🔒 | Board view: entries grouped by status, ordered by position. |
| GET | `/pipeline?view=table&status=…&dueBefore=…&limit=…` | 🔒 | Table view with filters and cursor pagination. |
| POST | `/pipeline` | 🔒 | Add company to pipeline `{ companyId, jobPostingId?, status? }`. 409 if already present. |
| GET | `/pipeline/:id` | 🔒 | Entry with company, latest notes, last messages, status history. |
| PATCH | `/pipeline/:id` | 🔒 | Update `status`, `nextFollowUpAt`, `interviewAt`, `jobPostingId`. Status change validated and history written in the same transaction. |
| POST | `/pipeline/:id/move` | 🔒 | Kanban move `{ status, position }`. Renumbers positions inside a transaction. |
| DELETE | `/pipeline/:id` | 🔒 | Remove from pipeline (company stays). |
| GET | `/pipeline/:id/history` | 🔒 | Status change list. |

Example: `PATCH /pipeline/:id`

```json
{ "status": "FOLLOW_UP_REQUIRED", "nextFollowUpAt": "2027-01-03" }
```

Response on invalid transition:

```json
{
  "error": {
    "code": "INVALID_TRANSITION",
    "message": "Cannot move from REJECTED to INTERVIEW_SCHEDULED. Reopen the entry first.",
    "details": [ { "path": "status", "message": "Transition not allowed" } ],
    "requestId": "…"
  }
}
```

(The transition rules start permissive: see DATABASE §3.6. The example describes one rule I may add later.)

---

## 12. Dashboard

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/dashboard/summary` | 🔒 | `{ shortlisted, emailsSentTotal, emailsSentThisWeek, repliesTotal, followUpsDue, interviewsUpcoming }`. |
| GET | `/dashboard/activity?limit=20` | 🔒 | Recent activity entries (summary, type, entity reference, createdAt). |
| GET | `/dashboard/funnel` | 🔒 | Count per pipeline status. |
| GET | `/dashboard/sent-by-week?weeks=8` | 🔒 | Emails sent per week for the bar chart. |
| GET | `/dashboard/due` | 🔒 | Pipeline entries with follow-ups due today or overdue; `interviews` upcoming in next 14 days. |

All dashboard endpoints are read-only and use aggregate SQL in the repository layer. Each is a candidate for a single query if the number of round-trips becomes a problem (measure first).

---

## 13. Uploading Files: Rules Summary

- Resume: PDF only; magic bytes `%PDF-`; max 5 MB; one file per request.
- CSV import: UTF-8; max 2 MB; max 2,000 rows per import; header row must contain `title`, `company`, `location`, `applyUrl`; other columns optional. Each row is validated independently; valid rows are saved, invalid rows reported with row numbers.

---

## 14. Endpoint Inventory (for milestone planning)

| Milestone | Endpoints |
|---|---|
| M2 Foundation | `GET /health` |
| M3 Auth | `/auth/google/*`, `/auth/me`, `/auth/logout` |
| M2/M7 Gmail connect | `/integrations/google/*` |
| M4 Profile and resumes | `/profile*`, `/skills`, `/resumes*` |
| M5 Companies and jobs | `/companies*`, `/contacts/:id`, `/notes/:id`, `/jobs*`, `/job-sources` (read-only) |
| M6 Matching | `/jobs/:id/match`, `/matching/*` |
| M7 Outreach | `/outreach/*` |
| M8 Pipeline and dashboard | `/pipeline*`, `/dashboard/*` |
| M9 Hardening | Rate limits, origin checks, `/health` details, error audit |

## 15. Open API Decisions

1. **Cursor vs offset pagination:** cursor chosen. Revisit only if I need "jump to page 5".
2. **Full-section replacement for resume sections:** simpler for the client, slightly wasteful. Accept for MVP.
3. **Delete semantics for companies with messages:** the current draft says messages cascade. This is destructive; the recommended default is to block deletion when outbound messages exist and require archiving instead. **Decide before M7.**
4. **`GET /jobs/:id/match` computing on read:** acceptable at design volume. If it becomes slow, compute on write (after resume or job change).
5. **Versioning the API:** `/api/v1` now; no v2 planned. Keep the prefix anyway — it costs nothing and documents intent.
