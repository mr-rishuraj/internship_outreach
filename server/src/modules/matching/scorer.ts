/**
 * Scores how well one resume fits one job. Pure: same inputs always give the same output,
 * and every number in the result can be explained from the breakdown.
 *
 * Version "weighted-v1". Changing any weight or rule means a new version name, so stored
 * scores from the old rules are recomputed rather than mixed with the new ones.
 */
export const ALGORITHM_VERSION = 'weighted-v1'

export const WEIGHTS = { skills: 0.5, role: 0.2, experience: 0.15, location: 0.15 } as const

export interface JobForScoring {
  roleType: string
  remoteType: 'REMOTE' | 'HYBRID' | 'ONSITE' | 'UNKNOWN'
  location: string
  experienceMinYears: number | null
  skills: Array<{ key: string; name: string; weight: number }>
}

export interface CandidateForScoring {
  skillKeys: Set<string>
  skillNames: Map<string, string>
  preferredRoleTypes: string[]
  remotePreference: 'REMOTE' | 'HYBRID' | 'ONSITE' | 'UNKNOWN'
  location: string
}

export interface MatchOutcome {
  score: number
  breakdown: Record<keyof typeof WEIGHTS, { score: number; weight: number }>
  matchedSkills: string[]
  missingSkills: string[]
  explanation: string
  algorithmVersion: typeof ALGORITHM_VERSION
}

/** Skills: the share of the job's skill weight that the resume covers. */
export function skillFit(job: JobForScoring, candidate: CandidateForScoring): { score: number; matched: string[]; missing: string[] } {
  if (job.skills.length === 0) return { score: 0.5, matched: [], missing: [] }
  const total = job.skills.reduce((sum, skill) => sum + skill.weight, 0)
  let covered = 0
  const matched: string[] = []
  const missing: string[] = []
  for (const skill of job.skills) {
    if (candidate.skillKeys.has(skill.key)) {
      covered += skill.weight
      matched.push(skill.name)
    } else {
      missing.push(skill.name)
    }
  }
  return { score: covered / total, matched, missing }
}

/** Role: 1 when the job's role type is one you asked for, 0.5 when you have not chosen any. */
export function roleFit(job: JobForScoring, candidate: CandidateForScoring): number {
  if (candidate.preferredRoleTypes.length === 0) return 0.5
  return candidate.preferredRoleTypes.includes(job.roleType) ? 1 : 0.2
}

/**
 * Experience: how well the job's required years suit a student or new graduate.
 * Placeholder rule until the candidate's own experience is stored (Stage 2.5 review item).
 */
export function experienceFit(minYears: number | null): number {
  if (minYears === null || minYears <= 1) return 1
  if (minYears === 2) return 0.6
  return 0.3
}

/** Location: remote jobs suit everyone; otherwise match your city and your work-style preference. */
export function locationFit(job: JobForScoring, candidate: CandidateForScoring): number {
  if (job.remoteType === 'REMOTE') return 1
  if (candidate.location && job.location.toLowerCase().includes(candidate.location.toLowerCase())) return 1
  if (candidate.remotePreference === 'REMOTE' && job.remoteType === 'ONSITE') return 0.2
  if (candidate.remotePreference === 'UNKNOWN') return 0.7
  return 0.5
}

export function scoreMatch(job: JobForScoring, candidate: CandidateForScoring): MatchOutcome {
  const skills = skillFit(job, candidate)
  const parts = {
    skills: skills.score,
    role: roleFit(job, candidate),
    experience: experienceFit(job.experienceMinYears),
    location: locationFit(job, candidate),
  }
  const weighted = (Object.keys(WEIGHTS) as Array<keyof typeof WEIGHTS>).reduce(
    (sum, key) => sum + parts[key] * WEIGHTS[key],
    0,
  )
  const score = Math.round(weighted * 100)

  const breakdown = {} as MatchOutcome['breakdown']
  for (const key of Object.keys(WEIGHTS) as Array<keyof typeof WEIGHTS>) {
    breakdown[key] = { score: round2(parts[key]), weight: WEIGHTS[key] }
  }

  const coverage = job.skills.length
    ? `${skills.matched.length} of ${job.skills.length} listed skills`
    : 'no skills listed for this job'
  const missing = skills.missing.length ? ` Missing: ${skills.missing.join(', ')}.` : ''

  return {
    score,
    breakdown,
    matchedSkills: skills.matched,
    missingSkills: skills.missing,
    explanation: `Skill overlap: ${coverage}.${missing}`,
    algorithmVersion: ALGORITHM_VERSION,
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}
