import { ValidationError } from '../../utils/errors.js'
import { normalizeCompanyName } from '../companies/normalize.js'
import { ROLE_TYPES } from '../profile/profile.schema.js'
import { normalizeDedupeKey } from './dedupe.js'
import { parseCsv } from './csv.js'
import type { JobsRepository } from './jobs.repository.js'
import { EMPLOYMENT_TYPES, REMOTE_TYPES } from './jobs.schema.js'

export const MAX_IMPORT_ROWS = 2000
export const REQUIRED_COLUMNS = ['title', 'company', 'location', 'applyurl'] as const

export interface ImportSummary {
  dryRun: boolean
  created: number
  updated: number
  /** Rows that could not be saved, each with its line number in the file. */
  skipped: number
  errors: Array<{ row: number; message: string }>
}

interface ParsedRow {
  companyName: string
  title: string
  location: string
  applyUrl: string
  description: string
  sourceUrl: string | null
  roleType: string
  employmentType: string
  remoteType: string
  stipendMin: number | null
  stipendMax: number | null
  experienceMinYears: number | null
  experienceMaxYears: number | null
  skills: string[]
}

/** Reads one row (a map of column name to text). Returns the first problem found, in plain words. */
export function parseImportRow(cells: Record<string, string>): { ok: true; row: ParsedRow } | { ok: false; message: string } {
  const text = (key: string) => (cells[key] ?? '').trim()
  const fail = (message: string) => ({ ok: false as const, message })

  const title = text('title')
  const companyName = text('company')
  const applyUrl = text('applyurl')
  if (!title) return fail('Title is missing.')
  if (!companyName) return fail('Company is missing.')
  if (!/^https?:\/\/\S+$/.test(applyUrl)) return fail('Apply link must start with http:// or https://.')

  const roleRaw = (text('roletype') || 'other').toLowerCase()
  if (!(ROLE_TYPES as readonly string[]).includes(roleRaw)) return fail(`Unknown role type "${roleRaw}".`)
  const remoteRaw = (text('remotetype') || 'UNKNOWN').toUpperCase()
  if (!(REMOTE_TYPES as readonly string[]).includes(remoteRaw)) return fail(`Unknown remote type "${remoteRaw}".`)
  const employmentRaw = (text('employmenttype') || 'INTERNSHIP').toUpperCase()
  if (!(EMPLOYMENT_TYPES as readonly string[]).includes(employmentRaw)) return fail(`Unknown employment type "${employmentRaw}".`)

  const number = (key: string): number | null | 'bad' => {
    const raw = text(key)
    if (raw === '') return null
    return /^\d+$/.test(raw) ? Number(raw) : 'bad'
  }
  const stipendMin = number('stipendmin')
  const stipendMax = number('stipendmax')
  const expMin = number('experienceminyears')
  const expMax = number('experiencemaxyears')
  if ([stipendMin, stipendMax, expMin, expMax].includes('bad')) return fail('Stipend and experience must be whole numbers.')
  if (typeof stipendMin === 'number' && typeof stipendMax === 'number' && stipendMax < stipendMin) {
    return fail('Maximum stipend is below the minimum.')
  }

  const sourceRaw = text('sourceurl')
  if (sourceRaw && !/^https?:\/\/\S+$/.test(sourceRaw)) return fail('Source link must start with http:// or https://.')

  return {
    ok: true,
    row: {
      companyName,
      title,
      location: text('location'),
      applyUrl,
      description: text('description').slice(0, 4000),
      sourceUrl: sourceRaw || null,
      roleType: roleRaw,
      employmentType: employmentRaw,
      remoteType: remoteRaw,
      stipendMin: stipendMin as number | null,
      stipendMax: stipendMax as number | null,
      experienceMinYears: expMin as number | null,
      experienceMaxYears: expMax as number | null,
      skills: text('skills').split(';').map((s) => s.trim()).filter(Boolean).slice(0, 40),
    },
  }
}

/**
 * Imports jobs from CSV text. Each row stands on its own: good rows are saved, bad rows are
 * reported with their line number. Importing the same file again updates the jobs (no copies).
 * With dryRun, nothing is written; the summary says what would happen.
 */
export async function importJobsCsv(deps: {
  repo: JobsRepository
  userId: string
  text: string
  dryRun: boolean
}): Promise<ImportSummary> {
  const { repo, userId, dryRun } = deps
  const rows = parseCsv(deps.text)
  if (rows.length === 0) throw new ValidationError([{ path: 'file', message: 'The file is empty.' }])

  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s_-]/g, ''))
  const missing = REQUIRED_COLUMNS.filter((column) => !header.includes(column))
  if (missing.length > 0) {
    throw new ValidationError([{ path: 'file', message: `Missing column(s): ${missing.join(', ')}.` }])
  }
  const data = rows.slice(1)
  if (data.length > MAX_IMPORT_ROWS) {
    throw new ValidationError([{ path: 'file', message: `Import up to ${MAX_IMPORT_ROWS} rows at a time.` }])
  }

  const summary: ImportSummary = { dryRun, created: 0, updated: 0, skipped: 0, errors: [] }
  const valid: Array<{ line: number; row: ParsedRow; dedupeKey: string }> = []

  data.forEach((cells, index) => {
    const line = index + 2 // header is line 1
    const record: Record<string, string> = {}
    header.forEach((name, column) => {
      record[name] = cells[column] ?? ''
    })
    const parsed = parseImportRow(record)
    if (!parsed.ok) {
      summary.errors.push({ row: line, message: parsed.message })
      return
    }
    valid.push({
      line,
      row: parsed.row,
      dedupeKey: normalizeDedupeKey({
        companyName: parsed.row.companyName,
        title: parsed.row.title,
        location: parsed.row.location,
        applyUrl: parsed.row.applyUrl,
      }),
    })
  })
  summary.skipped = summary.errors.length

  const existing = new Set(
    (await repo.findByDedupeKeys(userId, [...new Set(valid.map((v) => v.dedupeKey))])).map((j) => j.dedupeKey),
  )
  const seen = new Set<string>()
  const sourceId = dryRun ? null : await repo.ensureSource('CSV import', 'CSV')

  for (const item of valid) {
    const alreadyThere = existing.has(item.dedupeKey) || seen.has(item.dedupeKey)
    seen.add(item.dedupeKey)
    if (dryRun) {
      if (alreadyThere) summary.updated++
      else summary.created++
      continue
    }
    try {
      const companyId = await repo.ensureCompany(userId, item.row.companyName, normalizeCompanyName(item.row.companyName))
      const fields = {
        companyId,
        sourceId,
        title: item.row.title,
        description: item.row.description,
        roleType: item.row.roleType,
        employmentType: item.row.employmentType as never,
        remoteType: item.row.remoteType as never,
        location: item.row.location,
        experienceMinYears: item.row.experienceMinYears,
        experienceMaxYears: item.row.experienceMaxYears,
        stipendMin: item.row.stipendMin,
        stipendMax: item.row.stipendMax,
        applyUrl: item.row.applyUrl,
        sourceUrl: item.row.sourceUrl,
        dedupeKey: item.dedupeKey,
      }
      const current = await repo.findDuplicate(userId, item.dedupeKey)
      if (current) {
        await repo.update(current.id, fields, item.row.skills)
        summary.updated++
      } else {
        await repo.create(userId, fields, item.row.skills)
        summary.created++
      }
    } catch {
      summary.skipped++
      summary.errors.push({ row: item.line, message: 'This row could not be saved. Check the values and try again.' })
    }
  }

  return summary
}
