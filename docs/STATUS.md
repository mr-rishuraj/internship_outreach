# Project Status

Last updated: 2026-12-20. This is the one-page view of where the project stands. Session details are in `docs/PROGRESS.md`, the plan is in `docs/STAGES.md`, and the design is in `docs/PRD.md`, `ARCHITECTURE.md`, `DATABASE.md` and `API.md`.

---

## 1. Done

### Stage 1: Frontend (complete)
- App shell, routing, design system (light and dark), all pages built.
- Browser-tested by you.
- The `client/src/mock/` folder still holds placeholder data for Pipeline, Dashboard and Outreach. Those pages are not wired to the API yet (Stages 3 and 4).

### Stage 2: Backend A, content (built; browser checks pending)
| Session | What | Status |
|---|---|---|
| 2.1 | Server foundation: envelopes, errors, logging, config | Merged to `main` |
| 2.2 | Google sign-in, sessions, route guard, sign-out | Merged to `main`. Sign-in works for you |
| 2.3 | Profile, resume upload, text reading, AI extraction (Gemini), primary resume | Merged to `main`. Extraction verified live |
| 2.4 | Companies, contacts, notes, duplicate checks | Merged to `main` |
| 2.5 | Jobs, bookmarks, CSV import, match score | Built on `stage-2-jobs`. **Not merged** |

### Extra: Startup job discovery (built; not yet saved)
- Built from `docs/STARTUP_INGESTION_GUIDE.md`, on `stage-2-startup-ingestion`. **Not merged.**
- Sources: YC directory mirror, company job boards (Ashby, Greenhouse, Lever), Hacker News "Who is hiring?" (official API). LinkedIn is not used.
- Live dry run: 190 roles fetched from 13 boards, 158 companies passed the startup filter, 74 roles passed the role filter. Nothing has been saved yet.

### Verification so far
- Server: 130 tests pass. Type check and lint clean.
- Client: build, lint and 19 tests pass.
- Live checks done for sign-in, resume upload and AI extraction, companies, CSV import, and the startup dry run.

---

## 2. Left to do

### Stage 2: finish
- Browser check of Profile, Resumes, Companies and Jobs (including the CSV import, bookmarks and the match panel). Sign-in is confirmed.
- Merge `stage-2-jobs` and then `stage-2-startup-ingestion` into `main`.
- Decide file storage: keep local disk for development, or move to Supabase Storage. Needed before deployment.
- Review items you decided to leave for later:
  - The experience rule (`server/src/modules/matching/scorer.ts`, placeholder).
  - The hand-labelled 10-job check.
  - Review of `normalizeCompanyName`, `normalizeDedupeKey` and the primary-resume swap.

### Stage 2: known gaps (deferred, not blocking)
- LinkedIn connections import: the export is yours to download; a CSV import for contacts is not built yet.
- Resume experience and education sections; skill aliases and a curated skill list.
- Rate limit on re-running AI extraction; logging of AI extraction failures.
- Manual job form with inline company creation; cursor paging for long lists.
- Startup discovery: the YC data is a community mirror (check its terms); watchlist board names need checking; Ashby's response format was only spot-checked; many roles are mid-level (`earlyCareerOnly` narrows them).
- Startup discovery: save a real sync, then add a scheduled run (later).

### Stage 3: Applying (not started)
- 3.1 Gmail connection: send-only permission, token stored encrypted (AES-256-GCM).
- 3.2 Email templates and AI drafts (Gemini), edited and confirmed by you before sending.
- 3.3 Sending through Gmail, with a confirmation step.
- 3.4 LinkedIn direct-message drafts (copy only; nothing sent automatically) and a per-company timeline.
- Block deleting a company that has sent messages.
- Wire the Outreach page to the API.

### Stage 4: Tracking (not started)
- 4.1 Reply tracking from Gmail, message history. Reading mail needs stricter Google review, so a manual fallback is planned.
- 4.2 Pipeline (board and table) on real data, with drag to move stages.
- 4.3 Dashboard and activity feed on real data, with follow-up reminders.

### Stage 5: Testing and deployment (not started)
- 5.1 Broader automated tests (end-to-end flows).
- 5.2 Security review: sign-in, uploads, tokens, rate limits, headers.
- 5.3 Deployment: frontend on Vercel, API on Render or Railway, database on Neon or Supabase. Production Google redirect address. Secure cookies on. Remove the `/design` page and the `mock/` folder.

---

## 3. Your action items
1. Browser-check Profile, Resumes, Companies and Jobs. Tell me anything that looks wrong.
2. Decide the storage option (local disk for now, or Supabase).
3. Review the three items above that you left for later (experience rule, hand-labelled check, the three functions I wrote as your parts).
4. Check the YC mirror's terms (`yc-oss.github.io`), and the watchlist company names you care about.
5. Decide on the startup filter: keep the broad default, or turn on `earlyCareerOnly`.
6. Merge `stage-2-jobs` and `stage-2-startup-ingestion` when you're happy, or tell me to do it.
7. Optional: download your LinkedIn data export (Settings → Data privacy → Get a copy of your data) and send the Connections CSV when the contacts import is ready.

---

## 4. Branches

| Branch | Contains | Merged to `main`? |
|---|---|---|
| `main` | Sessions 1.x, 2.1–2.4 | — |
| `stage-2-jobs` | Session 2.5 (jobs, bookmarks, CSV, matching) | No |
| `stage-2-startup-ingestion` | Session 2.5 plus startup discovery | No (built on `stage-2-jobs`; merge it after or instead) |

Other `stage-2-*` branches (`auth`, `resumes`, `companies`, `backend`) are already merged and can be deleted.
