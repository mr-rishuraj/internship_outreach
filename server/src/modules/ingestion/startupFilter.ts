import type { CompanyStage, EmploymentType, RemoteType } from '../../generated/prisma/client.js'
import type { IngestionFilterConfig, RawJobCandidate, StartupMeta } from './types.js'

const BLOCKED_STAGES: ReadonlySet<CompanyStage> = new Set(['PUBLIC', 'IDEA'])

/**
 * Parses a YC batch label into a 4-digit year.
 * Handles short codes ("W24", "S23", "F25", "X25", "P25") and full labels ("Summer 2025", "Winter 2026").
 */
export function parseYcBatchYear(batch: string | null | undefined): number | null {
  if (!batch) return null
  const trimmed = batch.trim()

  const shortMatch = /^(?:YC\s+)?[WSFXP](\d{2})$/i.exec(trimmed)
  if (shortMatch) {
    const yy = Number(shortMatch[1])
    return yy >= 50 ? 1900 + yy : 2000 + yy
  }

  const fullMatch = /\b(20\d{2})\b/.exec(trimmed)
  if (fullMatch) return Number(fullMatch[1])

  return null
}

/**
 * Evaluates whether a startup sits inside the "Goldilocks" window:
 * recently funded (~5–7 years old max), not too small (hires interns), and not too big.
 */
export function evaluateStartup(
  startup: StartupMeta,
  config: IngestionFilterConfig,
): { ok: true; inferredYear: number | null } | { ok: false; reason: string } {
  const stage = startup.stage ?? 'OTHER'
  if (BLOCKED_STAGES.has(stage)) {
    return { ok: false, reason: `Stage ${stage} is outside target window.` }
  }

  const inferredYear = startup.foundedYear ?? parseYcBatchYear(startup.batch)
  if (inferredYear !== null) {
    const ageYears = config.referenceYear - inferredYear
    if (ageYears > config.maxAgeYears) {
      return { ok: false, reason: `Too old (${ageYears} yrs > max ${config.maxAgeYears} yrs; year ${inferredYear}).` }
    }
    if (ageYears < -1) {
      return { ok: false, reason: `Invalid future founding year (${inferredYear}).` }
    }
  }

  if (startup.teamSize !== null && startup.teamSize !== undefined) {
    if (startup.teamSize < config.minTeamSize) {
      return { ok: false, reason: `Team too small (${startup.teamSize} < min ${config.minTeamSize}).` }
    }
    if (startup.teamSize > config.maxTeamSize) {
      return { ok: false, reason: `Team too large (${startup.teamSize} > max ${config.maxTeamSize}).` }
    }
  } else if (!config.allowUnknownSize) {
    return { ok: false, reason: 'Team size unknown and allowUnknownSize is false.' }
  }

  // Pre-seed startups are only kept when they have enough people (>= minTeamSize) to support an intern.
  if (stage === 'PRE_SEED' && (startup.teamSize ?? 0) < config.minTeamSize) {
    return { ok: false, reason: 'Pre-seed startup below minimum team size.' }
  }

  return { ok: true, inferredYear }
}

const INTERN_TITLE_RE = /\b(intern|internship|co-?op|summer\s+20\d{2}|winter\s+20\d{2}|fall\s+20\d{2})\b/i
const EARLY_CAREER_RE = /\b(new\s*grad|entry[\s-]?level|junior|jr\.?|associate|early[\s-]?career|graduate\s+engineer|level\s*1|l1|sde\s*1|swe\s*i\b)\b/i
const SENIOR_TITLE_RE =
  /\b(senior|sr\.?|staff|principal|distinguished|lead|manager|director|vp|vice\s+president|head\s+of|chief|cto|architect|iii|iv|v\b)\b/i
const TECH_ROLE_RE =
  /\b(software|engineer|developer|swe|sde|backend|back[\s-]?end|frontend|front[\s-]?end|full[\s-]?stack|fullstack|data|ml|machine\s+learning|ai|platform|infrastructure|devops|cloud|mobile|ios|android|security|qa|test|technical\s+staff|founding\s+engineer)\b/i

/**
 * Checks whether a job candidate is a technical internship or early-career role.
 */
export function evaluateRole(
  candidate: RawJobCandidate,
  config: IngestionFilterConfig,
): { ok: true; employmentType: EmploymentType } | { ok: false; reason: string } {
  const title = candidate.title.trim()
  const combined = `${title}\n${candidate.description.slice(0, 1500)}`

  if (!TECH_ROLE_RE.test(title) && !TECH_ROLE_RE.test(candidate.roleType ?? '')) {
    return { ok: false, reason: 'Not a software/data/ML engineering role.' }
  }

  const isIntern = candidate.employmentType === 'INTERNSHIP' || INTERN_TITLE_RE.test(title)
  if (isIntern) {
    return { ok: true, employmentType: 'INTERNSHIP' }
  }

  if (config.internshipsOnly) {
    return { ok: false, reason: 'internshipsOnly is enabled and title is not an internship.' }
  }

  if (SENIOR_TITLE_RE.test(title)) {
    return { ok: false, reason: 'Senior or leadership title excluded.' }
  }

  if (candidate.experienceMinYears != null && candidate.experienceMinYears > 2) {
    return { ok: false, reason: `Requires ${candidate.experienceMinYears}+ years experience.` }
  }

  // Reject descriptions explicitly asking for 4+ years of experience.
  const expMatch = /\b([4-9]|1\d)\+?\s+years?\b/i.exec(combined)
  if (expMatch && !EARLY_CAREER_RE.test(title)) {
    return { ok: false, reason: `Description asks for ${expMatch[1]}+ years experience.` }
  }

  const isEarlyCareer =
    EARLY_CAREER_RE.test(combined) ||
    /\b(0[\s–-]+[12]\s+years?|new\s+grads?\s+(ok|welcome))\b/i.test(combined) ||
    candidate.experienceMinYears === 0 ||
    candidate.experienceMinYears === 1

  if (!isEarlyCareer && config.earlyCareerOnly) {
    return { ok: false, reason: 'No internship or early-career signal found.' }
  }

  return { ok: true, employmentType: candidate.employmentType ?? 'FULL_TIME' }
}

export function inferRoleType(title: string, description: string): string {
  const text = `${title} ${description.slice(0, 800)}`.toLowerCase()
  if (/\b(full[\s-]?stack|fullstack)\b/.test(text)) return 'fullstack'
  if (/\b(front[\s-]?end|frontend|react|ui\s+engineer)\b/.test(title.toLowerCase())) return 'frontend'
  if (/\b(back[\s-]?end|backend|api|distributed\s+systems)\b/.test(title.toLowerCase())) return 'backend'
  if (/\b(machine\s+learning|\bml\b|\bai\b|llm|nlp|computer\s+vision|research\s+engineer)\b/.test(title.toLowerCase())) return 'ml'
  if (/\b(data\s+engineer|data\s+scien|analytics)\b/.test(title.toLowerCase())) return 'data'
  if (/\b(mobile|ios|android|react\s+native|flutter|kotlin)\b/.test(title.toLowerCase())) return 'mobile'
  if (/\b(devops|sre|infrastructure|platform|cloud)\b/.test(title.toLowerCase())) return 'devops'
  if (/\b(security|infosec|appsec)\b/.test(title.toLowerCase())) return 'security'
  if (/\b(embedded|firmware|robotics|hardware)\b/.test(title.toLowerCase())) return 'embedded'
  if (/\b(qa|test|sdet)\b/.test(title.toLowerCase())) return 'testing'
  if (/\b(software|engineer|developer|member\s+of\s+technical\s+staff)\b/.test(title.toLowerCase())) return 'fullstack'
  return 'other'
}

export function inferRemoteType(location: string, description: string): RemoteType {
  const combined = `${location} ${description.slice(0, 600)}`.toLowerCase()
  if (/\bhybrid\b/.test(combined)) return 'HYBRID'
  if (/\bremote\b/.test(combined)) return 'REMOTE'
  if (/\b(on[\s-]?site|in[\s-]?person|in[\s-]?office)\b/.test(combined)) return 'ONSITE'
  return 'UNKNOWN'
}

const KNOWN_SKILLS: ReadonlyArray<[RegExp, string]> = [
  [/\breact(?:\.js|js)?\b/i, 'React'],
  [/\bnext\.?js\b/i, 'Next.js'],
  [/\btypescript\b/i, 'TypeScript'],
  [/\bjavascript\b/i, 'JavaScript'],
  [/\bnode\.?js\b/i, 'Node.js'],
  [/\bexpress(?:\.js)?\b/i, 'Express'],
  [/\bpostgres(?:ql)?\b/i, 'PostgreSQL'],
  [/\bprisma\b/i, 'Prisma'],
  [/\btailwind(?:\s*css)?\b/i, 'Tailwind CSS'],
  [/\boauth\b/i, 'OAuth'],
  [/\brest(?:ful)?\s*api/i, 'REST API'],
  [/\bgraphql\b/i, 'GraphQL'],
  [/\bpython\b/i, 'Python'],
  [/\bfastapi\b/i, 'FastAPI'],
  [/\bdjango\b/i, 'Django'],
  [/\bgolang\b|\bgo\s+developer\b/i, 'Go'],
  [/\brust\b/i, 'Rust'],
  [/\bjava\b/i, 'Java'],
  [/\bc\+\+\b/i, 'C++'],
  [/\bsql\b/i, 'SQL'],
  [/\bmongodb\b/i, 'MongoDB'],
  [/\bredis\b/i, 'Redis'],
  [/\bdocker\b/i, 'Docker'],
  [/\bkubernetes\b|\bk8s\b/i, 'Kubernetes'],
  [/\baws\b/i, 'AWS'],
  [/\bgcp\b|google\s+cloud/i, 'GCP'],
  [/\bgit\b/i, 'Git'],
  [/\bpytorch\b/i, 'PyTorch'],
  [/\bllm(?:s)?\b/i, 'LLMs'],
]

export function extractSkills(text: string): string[] {
  const found: string[] = []
  for (const [pattern, label] of KNOWN_SKILLS) {
    if (pattern.test(text)) found.push(label)
  }
  return found.slice(0, 40)
}
