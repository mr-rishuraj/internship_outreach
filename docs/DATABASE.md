# Database Design

Status: Proposed (Phase 1). Target: PostgreSQL via Prisma. Final schema is written in `server/prisma/schema.prisma` in Milestone 3, not before.

---

## 1. Conventions

- **Primary keys:** `id uuid` (Prisma `@default(uuid())` or `gen_random_uuid()`). Non-guessable, so IDs in URLs do not leak counts.
- **Timestamps:** every table has `createdAt timestamptz not null default now()` and, where rows change, `updatedAt timestamptz`.
- **Ownership:** every user-owned table has `userId uuid not null` with a foreign key to `User`. Every query filters by it.
- **Naming:** Prisma models in PascalCase; database tables and columns follow Prisma defaults (`@@map` only if needed). Columns in camelCase in Prisma, mapped to snake_case in SQL only if we decide so in M3 (recommended: keep Prisma defaults to avoid mapping noise).
- **Enums:** Postgres enums via Prisma `enum` for fixed sets (statuses, styles). Changing an enum needs a migration, which is acceptable.
- **Deletes:** hard delete with `onDelete` rules. Child rows that have no meaning alone cascade (`Contact` → `Company`). Rows with history (e.g., `OutreachMessage`) use `SetNull` or `Restrict` so history is not lost by accident.
- **Money/stipend:** integer amount in the smallest unit of the currency's common monthly figure (e.g., `stipendMonthly Int` in whole currency units) plus `currency char(3)`. Avoid floats.
- **Text search:** B-tree on frequently filtered columns; `pg_trgm` GIN index on job title/company name only if simple `ILIKE` becomes slow (not now).

## 2. Entity Overview

```
User ──< Session
  │
  ├──1 GoogleAccount            (encrypted Gmail refresh token)
  ├──1 Profile ──< ProfileSkill >── Skill
  ├──< Resume ──< ResumeSkill >── Skill     (structured extraction)
  │      └─< ResumeProject, ResumeExperience, ResumeEducation   (see §3.4)
  ├──< Company ──< Contact
  │      ├──< Note
  │      ├──1 PipelineEntry ──< PipelineStatusChange
  │      ├──< OutreachDraft
  │      └──< OutreachMessage
  ├──< EmailTemplate
  ├──< Bookmark >── JobPosting
  ├──< MatchResult >── JobPosting, Resume
  └──< Activity

JobSource ──< JobPosting >── Company
JobSource ──< IngestionRun
```

Note: `JobPosting` is shared data (not per-user), because a job listing is a fact about the world. Per-user state for it (bookmarks, match results) lives in separate tables. This is a deliberate design choice: it keeps the job catalogue deduplicated and makes it obvious what belongs to me.

## 3. Tables

### 3.1 Identity and auth

**User**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| googleSub | text unique not null | Google's stable user ID |
| email | text unique not null | Lower-cased |
| name | text | |
| avatarUrl | text | |
| createdAt, updatedAt | timestamptz | |

**Session**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK → User, cascade | Index |
| tokenHash | text unique not null | SHA-256 of the cookie token; never the raw token |
| expiresAt | timestamptz not null | Index (for cleanup) |
| userAgent, ipHash | text | Optional; hashed IP only |
| createdAt | timestamptz | |

**GoogleAccount** (one per user; isolates OAuth secrets)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK → User, cascade, **unique** | One Google account connected for mail |
| email | text | Gmail address used for sending |
| refreshTokenEncrypted | text not null | AES-256-GCM output (see ARCHITECTURE §6.3) |
| keyVersion | int not null default 1 | For future key rotation |
| scopes | text[] | Scopes granted, for display and checks |
| connectedAt | timestamptz | |
| revokedAt | timestamptz | Set on disconnect; row kept or deleted (decide in M2) |
| lastError | text | Last refresh failure, for the settings page |

### 3.2 Profile and skills

**Profile** (one per user; the "editable self")
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK, cascade, **unique** | |
| headline | text | e.g., "CS undergrad, backend engineer" |
| location | text | |
| preferredRoleTypes | text[] | e.g., `{backend, fullstack}` |
| remotePreference | RemoteType enum | |
| minStipendMonthly | int | |
| updatedAt | timestamptz | |

**Skill** (global normalised vocabulary; shared across users)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| name | text not null | Display name, e.g., "PostgreSQL" |
| normalizedName | text **unique** | Lower-case, punctuation stripped, e.g., `postgresql` |
| category | SkillCategory enum | LANGUAGE, FRAMEWORK, DATABASE, TOOL, CONCEPT, OTHER |

**SkillAlias** — synonyms for matching: `aliasNormalized` unique → `skillId`. Example: `postgres` → `PostgreSQL`, `node` → `Node.js`.

**ProfileSkill** (many-to-many, with level)
| Column | Type | Notes |
|---|---|---|
| profileId | uuid FK, cascade | |
| skillId | uuid FK | |
| level | SkillLevel enum (BEGINNER, WORKING, STRONG) | Optional, used in scoring |
| | | PK (profileId, skillId) |

### 3.3 Resumes

**Resume** (one row per resume version)
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK, cascade | Index |
| label | text not null | "Backend 2026" |
| originalFilename | text | Display only; never used in storage paths |
| storageKey | text not null | e.g., `users/{userId}/resumes/{uuid}.pdf` |
| fileSizeBytes | int | |
| rawText | text | Extracted text |
| parseStatus | ParseStatus enum | PENDING, PROCESSING, PARSED, NEEDS_REVIEW, FAILED |
| parseError | text | Short, safe message |
| isPrimary | boolean default false | Partial unique index: one primary per user (see §5) |
| createdAt, updatedAt | timestamptz | |

**ResumeSkill** — (resumeId, skillId) PK, plus `source` (AI or MANUAL) and `isEdited` flag.

**ResumeExperience** — resumeId FK, `company`, `role`, `startDate date`, `endDate date null`, `description text`, `sortOrder int`.

**ResumeProject** — resumeId FK, `name`, `description text`, `url text`, `technologies text[]`, `sortOrder int`.

**ResumeEducation** — resumeId FK, `institution`, `degree`, `field`, `startDate`, `endDate`, `grade text`, `sortOrder`.

Why separate tables instead of one JSONB column? Projects and skills are queried (matching uses skills; the outreach engine picks projects), and separate rows make edits and validation straightforward. The raw extracted text is kept as JSON-free text for re-parsing.

Simpler alternative I considered: `parsedJson jsonb` on `Resume`. Easier to start, harder to query and to index. Acceptable fallback if M4 feels heavy; decide then.

### 3.4 Companies and contacts

**Company**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK, cascade | |
| name | text not null | |
| normalizedName | text not null | For duplicate detection |
| websiteUrl | text | |
| websiteDomain | text | e.g., `example.com`, derived from URL |
| industry | text | |
| description | text | |
| stage | CompanyStage enum | IDEA, PRE_SEED, SEED, SERIES_A_PLUS, GROWTH, PUBLIC, OTHER |
| location | text | |
| careersUrl | text | |
| linkedinUrl | text | Company page |
| createdAt, updatedAt | | |

Constraints: `unique(userId, websiteDomain)` (where not null — partial index) and `unique(userId, normalizedName)`. Duplicate detection returns 409 with the existing ID.

**Contact**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| companyId | uuid FK → Company, cascade | Index |
| userId | uuid FK, cascade | Denormalised for ownership checks and simple queries |
| fullName | text not null | |
| title | text | e.g., "CTO", "Founder", "Engineering Manager" |
| linkedinUrl | text | Only the profile URL I enter; no scraping |
| email | text | Manually entered; optional; lower-cased |
| isPrimary | boolean default false | Partial unique: at most one primary per company (see §5) |
| notes | text | |
| createdAt, updatedAt | | |

Index: `(userId, companyId)`; partial unique for `isPrimary`.

**Note** — id, userId, companyId FK cascade, contactId FK nullable (SetNull), body text, createdAt. Index `(companyId, createdAt desc)`.

### 3.5 Jobs (shared catalogue)

**JobSource**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| name | text unique | "Manual", "CSV import", "Greenhouse: Acme" |
| kind | SourceKind enum | MANUAL, CSV, API_ADAPTER, CAREERS_PAGE |
| baseUrl | text | |
| termsNote | text | Why this access is permitted (required before enabling an adapter) |
| enabled | boolean default true | |
| lastRunAt | timestamptz | |

**JobPosting**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| companyId | uuid FK → Company, **restrict** | A job must belong to a company |
| sourceId | uuid FK → JobSource | |
| externalId | text | ID in the source system; null for manual |
| dedupeKey | text unique not null | sha256 of normalised(company, title, location, applyUrl) |
| title | text not null | |
| description | text | |
| roleType | text | e.g., "backend", "frontend", "data" |
| employmentType | EmploymentType enum | INTERNSHIP, PART_TIME, FULL_TIME, CONTRACT |
| remoteType | RemoteType enum | REMOTE, HYBRID, ONSITE, UNKNOWN |
| location | text | |
| experienceMinYears | smallint | |
| experienceMaxYears | smallint | |
| stipendMin, stipendMax | int | Monthly, whole currency units |
| currency | char(3) | |
| applyUrl | text | |
| sourceUrl | text | Where I found it |
| status | JobStatus enum | ACTIVE, CLOSED, UNKNOWN |
| firstSeenAt | timestamptz not null | |
| lastVerifiedAt | timestamptz | Manual or adapter check |
| createdAt, updatedAt | | |

Constraints: `unique(sourceId, externalId)` where externalId not null.
Indexes: `(companyId)`, `(status, lastVerifiedAt)`, `(remoteType)`, `(roleType)`, `(stipendMin)`. Index choice is driven by FR-J2 filters; verify with `EXPLAIN` in M5.

**JobSkill** — (jobPostingId, skillId) PK, `weight smallint` (1–3: how important the skill is for this job; default 2). Weight is part of matching (Section 5 of ARCHITECTURE/ROADMAP).

**IngestionRun** — id, sourceId FK, startedAt, finishedAt, status (RUNNING, SUCCEEDED, FAILED), fetchedCount, createdCount, updatedCount, errorMessage. Written by adapters (later milestone). Kept from day one to observe what happened.

**Bookmark** — (userId, jobPostingId) PK, createdAt. Index on `(userId, createdAt desc)`.

**MatchResult**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK | |
| resumeId | uuid FK, cascade | |
| jobPostingId | uuid FK, cascade | |
| score | smallint | 0–100 |
| breakdown | jsonb | Per-component scores and weights |
| matchedSkills | text[] | Display |
| missingSkills | text[] | Display |
| algorithmVersion | text | e.g., `weighted-v1` |
| computedAt | timestamptz | |

Constraint: `unique(resumeId, jobPostingId, algorithmVersion)`. Index `(userId, resumeId, score desc)` for recommendations.

### 3.6 Pipeline (CRM)

**PipelineEntry** — one per company per user.
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK | |
| companyId | uuid FK, cascade | |
| jobPostingId | uuid FK, set null | Optional: the role I am pursuing |
| status | PipelineStatus enum | Default DISCOVERED |
| lastContactedAt | timestamptz | Set on send |
| nextFollowUpAt | date | Drives "Due" lists; date, not timestamp |
| interviewAt | timestamptz | Used when status = INTERVIEW_SCHEDULED |
| rank / position | int | Kanban ordering within a column (optional; decide in M8) |
| createdAt, updatedAt | | |

Constraints: `unique(userId, companyId)`.
Indexes: `(userId, status)`, `(userId, nextFollowUpAt)`, `(userId, interviewAt)`.

**PipelineStatusChange** — id, pipelineEntryId FK cascade, fromStatus, toStatus, changedAt, source (MANUAL, SYSTEM e.g. SENT/REPLIED). Index `(pipelineEntryId, changedAt)`.

Allowed transitions are enforced in the service layer (not in the DB), e.g., you cannot go from CLOSED to INTERVIEW_SCHEDULED without reopening. Keeping rules in code keeps them easy to change. Start permissive; add rules only when a real mistake happens.

### 3.7 Outreach

**EmailTemplate** — id, userId, name, style (OutreachStyle enum), channel (EMAIL or LINKEDIN_DM), subjectTemplate text null, bodyTemplate text, createdAt, updatedAt. Index `(userId, channel)`.

**OutreachDraft** — AI or manual drafts, not yet sent or sent.
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK, cascade | |
| companyId | uuid FK, cascade | |
| contactId | uuid FK, set null | |
| jobPostingId | uuid FK, set null | Optional context |
| resumeId | uuid FK, set null | Which resume version was used |
| templateId | uuid FK, set null | |
| channel | OutreachChannel enum | EMAIL, LINKEDIN_DM |
| style | OutreachStyle enum | |
| subject | text | Empty for LinkedIn |
| body | text not null | Edited version |
| generatedBy | text | Model ID, e.g., the Gemini model name |
| promptVersion | text | e.g., `outreach-v1` |
| inputSnapshot | jsonb | Facts provided to the model (for reproducibility) |
| status | DraftStatus enum | DRAFT, SENDING, SENT, SEND_FAILED, DISCARDED |
| sendError | text | Safe message |
| createdAt, updatedAt | | |

Index: `(userId, status)`, `(companyId, createdAt desc)`.

**OutreachMessage** — the communication history (both directions).
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| userId | uuid FK, cascade | |
| companyId | uuid FK, cascade | Denormalised for the company timeline |
| contactId | uuid FK, set null | |
| draftId | uuid FK, set null | Set for outbound messages sent from a draft |
| direction | Direction enum | OUTBOUND, INBOUND |
| channel | OutreachChannel enum | EMAIL, LINKEDIN_DM (manual log) |
| gmailMessageId | text unique null | Prevents storing the same Gmail message twice |
| gmailThreadId | text | Index |
| fromAddress, toAddress | text | |
| subject | text | |
| bodyText | text | Plain text only in MVP |
| occurredAt | timestamptz not null | Sent or received time |
| createdAt | timestamptz | |

Indexes: `(companyId, occurredAt desc)`, `(userId, occurredAt desc)`, `(gmailThreadId)`.

Why store bodies? So history works if Gmail is disconnected, and so the dashboard and timeline do not call Gmail on every page load. Trade-off: copies of personal email text in my database. Acceptable for a personal tool, disclosed in the PRD privacy section.

### 3.8 Activity feed

**Activity** — id, userId, type (ActivityType enum: COMPANY_CREATED, STATUS_CHANGED, EMAIL_SENT, REPLY_RECEIVED, RESUME_UPLOADED, JOB_ADDED, FOLLOW_UP_SET …), entityType text, entityId uuid, summary text (pre-rendered, short), metadata jsonb, createdAt. Index `(userId, createdAt desc)`.

Written by services when something happens. Easier than building the feed as a UNION across six tables, and the summary is stable even if the source row changes. Trade-off: must remember to write it. Keep the list of writers small.

## 4. Enums (summary)

- `PipelineStatus`: DISCOVERED, SHORTLISTED, CONTACT_IDENTIFIED, EMAIL_DRAFTED, CONTACTED, REPLIED, FOLLOW_UP_REQUIRED, INTERVIEW_SCHEDULED, REJECTED, CLOSED
- `RemoteType`: REMOTE, HYBRID, ONSITE, UNKNOWN
- `EmploymentType`: INTERNSHIP, PART_TIME, FULL_TIME, CONTRACT
- `JobStatus`: ACTIVE, CLOSED, UNKNOWN
- `OutreachChannel`: EMAIL, LINKEDIN_DM
- `OutreachStyle`: CONCISE, FORMAL, ENTHUSIASTIC, TECHNICAL
- `DraftStatus`: DRAFT, SENDING, SENT, SEND_FAILED, DISCARDED
- `Direction`: OUTBOUND, INBOUND
- `ParseStatus`: PENDING, PROCESSING, PARSED, NEEDS_REVIEW, FAILED
- `CompanyStage`, `SkillCategory`, `SkillLevel`, `SourceKind`, `ActivityType`, `IngestionStatus`

Note on `PipelineStatus` values: "Contact identified" maps to `CONTACT_IDENTIFIED`. Display labels live in the frontend, not the database.

## 5. Constraints That Need Raw SQL in a Prisma Migration

Prisma cannot express these in the schema language directly; they are added as SQL in a migration:

```sql
-- At most one primary resume per user
CREATE UNIQUE INDEX one_primary_resume_per_user
  ON "Resume" ("userId") WHERE "isPrimary" = true;

-- At most one primary contact per company
CREATE UNIQUE INDEX one_primary_contact_per_company
  ON "Contact" ("companyId") WHERE "isPrimary" = true;

-- Unique company domain per user, only when the domain is known
CREATE UNIQUE INDEX company_domain_per_user
  ON "Company" ("userId", "websiteDomain") WHERE "websiteDomain" IS NOT NULL;

-- Jobs: unique external ID per source, only when present
CREATE UNIQUE INDEX job_external_id_per_source
  ON "JobPosting" ("sourceId", "externalId") WHERE "externalId" IS NOT NULL;
```

Setting a new primary must happen in one transaction: clear the old flag, then set the new one. Otherwise the unique index rejects the update. This is a good exercise in transactions.

## 6. Example Queries the Schema Must Serve

| Screen | Query shape | Supported by |
|---|---|---|
| Dashboard: follow-ups due | `PipelineEntry where userId and nextFollowUpAt <= today and status not in (REJECTED, CLOSED)` | `(userId, nextFollowUpAt)` |
| Dashboard: emails sent this week | `OutreachMessage where userId and direction = OUTBOUND and occurredAt >= weekStart` | `(userId, occurredAt)` |
| Kanban | `PipelineEntry where userId` grouped by status, joined with Company name | `(userId, status)` |
| Job search | `JobPosting` filters + `JobSkill` join for skill filter, paginated | Indexes on remoteType, roleType, stipendMin; join via JobSkill PK |
| Recommendations | `MatchResult where userId and resumeId order by score desc limit 25` | `(userId, resumeId, score desc)` |
| Company timeline | `OutreachMessage where companyId order by occurredAt desc` | `(companyId, occurredAt desc)` |
| Reply sync | `OutreachMessage where userId and direction = OUTBOUND and occurredAt >= now()-30d` | `(userId, occurredAt)` |

## 7. Migration and Seeding Plan

1. M3: initial migration with `User`, `Session`, `GoogleAccount`. Raw SQL constraints added in the same migration only where relevant.
2. M4: resume tables and Skill tables; seed a small Skill vocabulary (~100 common tech skills with aliases) from a versioned seed file.
3. M5: job and matching tables.
4. M7/M8: outreach and pipeline tables.
5. Every migration is committed and reviewed. Never edit a migration that has been applied to a shared database; add a new one.

## 8. Open Schema Decisions

| # | Question | Recommendation | Decide by |
|---|---|---|---|
| D1 | Store `Resume` details as relational tables or `parsedJson` JSONB? | Relational for skills and projects; JSONB fallback if M4 is too heavy. | M4 |
| D2 | Keep `GoogleAccount` row after disconnect, or delete? | Delete the token columns, keep the row with `revokedAt`, to show history. | M2 |
| D3 | Kanban ordering: `position` integer or fractional index? | Integer position with renumbering inside a transaction; simple. | M8 |
| D4 | Seed skills via file or admin UI? | Seed file; no admin UI needed. | M4 |
| D5 | Use snake_case columns in Postgres? | No; keep Prisma defaults (camelCase) to reduce mapping. | M3 |
