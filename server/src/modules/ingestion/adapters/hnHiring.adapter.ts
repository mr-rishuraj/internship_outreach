import { extractSkills, inferRemoteType, inferRoleType, parseYcBatchYear } from '../startupFilter.js'
import type { IngestionFilterConfig, JobAdapter, RawJobCandidate } from '../types.js'

interface AlgoliaSearchResponse {
  hits: Array<{ objectID: string; title?: string; created_at?: string }>
}

interface AlgoliaItem {
  id: number
  text?: string
  children?: AlgoliaItem[]
}

function decodeHtml(html: string): string {
  return html
    .replace(/<p>/gi, '\n')
    .replace(/<a[^>]+href="([^"]+)"[^>]*>.*?<\/a>/gi, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

function extractFirstUrl(text: string): string | null {
  const match = /https?:\/\/[^\s)>"']+/.exec(text)
  return match ? match[0].replace(/[.,;]+$/, '') : null
}

function parseHnComment(comment: AlgoliaItem): RawJobCandidate | null {
  if (!comment.text) return null
  const plain = decodeHtml(comment.text)
  const firstLine = plain.split('\n')[0]?.trim() ?? ''
  if (!firstLine.includes('|')) return null

  const parts = firstLine.split('|').map((p) => p.trim()).filter(Boolean)
  if (parts.length < 2) return null

  const rawCompany = parts[0]
  const batchMatch = /\(?(YC\s+[WSFXP]\d{2})\)?/i.exec(firstLine)
  const batch = batchMatch ? batchMatch[1].toUpperCase() : null
  const companyName = rawCompany.replace(/\(?(YC\s+[WSFXP]\d{2})\)?/i, '').trim()
  if (!companyName || companyName.length > 100) return null

  const roleHint = parts.find((p) => /\b(intern|engineer|developer|full[\s-]?stack|backend|frontend|ml|ai|data)\b/i.test(p))
  if (!roleHint) return null

  const location = parts.slice(1).find((p) => p !== roleHint && !/^https?:\/\//.test(p)) ?? 'Not specified'
  const link = extractFirstUrl(plain) ?? `https://news.ycombinator.com/item?id=${comment.id}`
  const isSeedOrSeries = /\b(seed|series\s+[ab]|yc\s+[wsfxp]\d{2})\b/i.test(plain)

  return {
    externalId: `hn:${comment.id}`,
    startup: {
      name: companyName,
      description: plain.slice(0, 500),
      location,
      batch,
      foundedYear: parseYcBatchYear(batch),
      stage: /\bseries\s+[ab]/i.test(plain) ? 'SERIES_A_PLUS' : isSeedOrSeries ? 'SEED' : 'OTHER',
    },
    title: roleHint.slice(0, 150),
    description: plain.slice(0, 4000),
    location: location.slice(0, 120),
    applyUrl: link.slice(0, 300),
    sourceUrl: `https://news.ycombinator.com/item?id=${comment.id}`,
    roleType: inferRoleType(roleHint, plain),
    remoteType: inferRemoteType(firstLine, plain),
    skills: extractSkills(plain),
  }
}

export function createHnHiringAdapter(): JobAdapter {
  return {
    id: 'hn-hiring',
    sourceName: 'Hacker News Who is Hiring (Algolia API)',
    kind: 'API_ADAPTER',
    baseUrl: 'https://hn.algolia.com/api/v1/',
    termsNote: 'Uses the official public Hacker News Algolia Search API (hn.algolia.com). Read-only.',

    async fetchCandidates(_config: IngestionFilterConfig): Promise<RawJobCandidate[]> {
      const searchRes = await fetch(
        'https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&query=Who%20is%20hiring&hitsPerPage=1',
        { signal: AbortSignal.timeout(10_000) },
      )
      if (!searchRes.ok) return []

      const search = (await searchRes.json()) as AlgoliaSearchResponse
      const latest = search.hits[0]
      if (!latest?.objectID) return []

      const itemRes = await fetch(`https://hn.algolia.com/api/v1/items/${latest.objectID}`, {
        signal: AbortSignal.timeout(15_000),
      })
      if (!itemRes.ok) return []

      const thread = (await itemRes.json()) as AlgoliaItem
      const candidates: RawJobCandidate[] = []
      for (const comment of thread.children ?? []) {
        const parsed = parseHnComment(comment)
        if (parsed) candidates.push(parsed)
      }
      return candidates
    },
  }
}
