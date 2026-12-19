import { extractSkills, inferRemoteType, inferRoleType } from '../startupFilter.js'
import type { IngestionFilterConfig, JobAdapter, RawJobCandidate, StartupMeta } from '../types.js'
import { discoverGoldilocksYcStartups, STARTUP_WATCHLIST, type AtsProvider } from '../watchlist.js'

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8_000),
      headers: { Accept: 'application/json', 'User-Agent': 'internship-outreach-personal/1.0' },
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

interface GreenhouseResponse {
  jobs?: Array<{
    id: number
    title: string
    absolute_url: string
    location?: { name?: string }
    content?: string
  }>
}

async function fetchGreenhouse(token: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  const data = await fetchJson<GreenhouseResponse>(
    `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true`,
  )
  if (!data?.jobs) return []
  return data.jobs.map((job) => {
    const description = stripHtml(job.content ?? '').slice(0, 4000)
    const location = job.location?.name ?? startup.location ?? ''
    return {
      externalId: `gh:${token}:${job.id}`,
      startup,
      title: job.title,
      description,
      location,
      applyUrl: job.absolute_url,
      sourceUrl: job.absolute_url,
      roleType: inferRoleType(job.title, description),
      remoteType: inferRemoteType(location, description),
      skills: extractSkills(`${job.title} ${description}`),
    }
  })
}

interface LeverPosting {
  id: string
  text: string
  hostedUrl: string
  applyUrl?: string
  descriptionPlain?: string
  categories?: { location?: string; commitment?: string }
  workplaceType?: string
}

async function fetchLever(slug: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  const postings = await fetchJson<LeverPosting[]>(
    `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`,
  )
  if (!Array.isArray(postings)) return []
  return postings.map((job) => {
    const description = (job.descriptionPlain ?? '').slice(0, 4000)
    const location = job.categories?.location ?? startup.location ?? ''
    const workplace = `${job.workplaceType ?? ''} ${location}`
    return {
      externalId: `lever:${slug}:${job.id}`,
      startup,
      title: job.text,
      description,
      location,
      applyUrl: job.applyUrl ?? job.hostedUrl,
      sourceUrl: job.hostedUrl,
      roleType: inferRoleType(job.text, description),
      remoteType: inferRemoteType(workplace, description),
      skills: extractSkills(`${job.text} ${description}`),
    }
  })
}

interface AshbyResponse {
  jobs?: Array<{
    id: string
    title: string
    jobUrl: string
    applyUrl?: string
    location?: string
    isRemote?: boolean
    workplaceType?: string
    employmentType?: string
    descriptionPlain?: string
  }>
}

async function fetchAshby(boardName: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  const data = await fetchJson<AshbyResponse>(
    `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(boardName)}?includeCompensation=true`,
  )
  if (!data?.jobs) return []
  return data.jobs.map((job) => {
    const description = (job.descriptionPlain ?? '').slice(0, 4000)
    const location = job.location ?? startup.location ?? ''
    const remoteHint = job.isRemote ? 'remote' : `${job.workplaceType ?? ''} ${location}`
    return {
      externalId: `ashby:${boardName}:${job.id}`,
      startup,
      title: job.title,
      description,
      location,
      applyUrl: job.applyUrl ?? job.jobUrl,
      sourceUrl: job.jobUrl,
      employmentType: job.employmentType === 'Intern' ? 'INTERNSHIP' : undefined,
      roleType: inferRoleType(job.title, description),
      remoteType: inferRemoteType(remoteHint, description),
      skills: extractSkills(`${job.title} ${description}`),
    }
  })
}

async function fetchForBoard(provider: AtsProvider, token: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  if (provider === 'greenhouse') return fetchGreenhouse(token, startup)
  if (provider === 'lever') return fetchLever(token, startup)
  return fetchAshby(token, startup)
}

function slugFromStartup(startup: StartupMeta): string | null {
  if (startup.websiteUrl) {
    try {
      const host = new URL(startup.websiteUrl).hostname.replace(/^www\./, '')
      const root = host.split('.')[0]
      if (root && root.length >= 2) return root.toLowerCase()
    } catch {
      // fall through to name slug
    }
  }
  const clean = startup.name.toLowerCase().replace(/[^a-z0-9]+/g, '')
  return clean.length >= 2 ? clean : null
}

/** Tries Ashby, then Greenhouse, then Lever with the same board name. Returns the first that has roles. */
async function fetchFirstBoard(slug: string, startup: StartupMeta): Promise<RawJobCandidate[]> {
  for (const provider of ['ashby', 'greenhouse', 'lever'] as const) {
    const roles = await fetchForBoard(provider, slug, startup)
    if (roles.length > 0) return roles
  }
  return []
}

/** Runs async tasks with a fixed concurrency cap to be polite to public APIs. */
async function mapConcurrent<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  let index = 0
  async function worker() {
    while (index < items.length) {
      const current = index++
      results[current] = await fn(items[current])
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

export function createYcAtsAdapter(options: { includeYcDiscovery?: boolean; ycDiscoveryLimit?: number } = {}): JobAdapter {
  const includeYcDiscovery = options.includeYcDiscovery ?? true
  const ycDiscoveryLimit = options.ycDiscoveryLimit ?? 30

  return {
    id: 'yc-ats',
    sourceName: 'YC + Public ATS (Ashby / Greenhouse / Lever)',
    kind: 'API_ADAPTER',
    baseUrl: 'https://yc-oss.github.io/api/companies/hiring.json',
    termsNote:
      'Uses public official JSON job-board APIs (Greenhouse, Lever, Ashby) and community YC OSS metadata. Read-only, rate-limited.',

    async fetchCandidates(config: IngestionFilterConfig): Promise<RawJobCandidate[]> {
      const seenNames = new Set(STARTUP_WATCHLIST.map((e) => e.startup.name.toLowerCase()))
      const discovered: Array<{ slug: string; startup: StartupMeta }> = []

      if (includeYcDiscovery) {
        for (const startup of await discoverGoldilocksYcStartups(config, ycDiscoveryLimit)) {
          if (seenNames.has(startup.name.toLowerCase())) continue
          const slug = slugFromStartup(startup)
          if (!slug) continue
          seenNames.add(startup.name.toLowerCase())
          discovered.push({ slug, startup })
        }
      }

      // Curated watchlist: each entry names its ATS and board token.
      const watched = await mapConcurrent(STARTUP_WATCHLIST, 5, (entry) =>
        fetchForBoard(entry.ats, entry.boardToken, entry.startup),
      )
      // Discovered companies: the board name is a guess from the website, so try each ATS in turn.
      const guessed = await mapConcurrent(discovered, 5, (item) => fetchFirstBoard(item.slug, item.startup))
      return [...watched.flat(), ...guessed.flat()]
    },
  }
}
