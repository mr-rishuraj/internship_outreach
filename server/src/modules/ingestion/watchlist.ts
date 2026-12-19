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
