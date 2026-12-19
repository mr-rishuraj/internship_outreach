import { describe, expect, it } from 'vitest'
import { experienceFit, scoreMatch, type CandidateForScoring, type JobForScoring } from './scorer.js'

const candidate: CandidateForScoring = {
  skillKeys: new Set(['typescript', 'postgresql']),
  skillNames: new Map([
    ['typescript', 'TypeScript'],
    ['postgresql', 'PostgreSQL'],
  ]),
  preferredRoleTypes: ['backend'],
  remotePreference: 'HYBRID',
  location: 'Bengaluru',
}

const job: JobForScoring = {
  roleType: 'backend',
  remoteType: 'HYBRID',
  location: 'Bengaluru, India',
  experienceMinYears: 0,
  skills: [
    { key: 'typescript', name: 'TypeScript', weight: 3 },
    { key: 'postgresql', name: 'PostgreSQL', weight: 2 },
    { key: 'kubernetes', name: 'Kubernetes', weight: 1 },
  ],
}

describe('scoreMatch', () => {
  it('weights skills by importance and lists what is missing', () => {
    const result = scoreMatch(job, candidate)
    // 5 of 6 weight points covered.
    expect(result.breakdown.skills.score).toBeCloseTo(5 / 6, 2)
    expect(result.matchedSkills).toEqual(['TypeScript', 'PostgreSQL'])
    expect(result.missingSkills).toEqual(['Kubernetes'])
    expect(result.explanation).toContain('Missing: Kubernetes.')
  })

  it('computes the total from the breakdown, so every point can be explained', () => {
    const result = scoreMatch(job, candidate)
    const fromParts = Object.values(result.breakdown).reduce((sum, part) => sum + part.score * part.weight, 0)
    expect(result.score).toBe(Math.round(fromParts * 100))
  })

  it('gives the full score for a perfect fit', () => {
    const perfect = scoreMatch(
      { ...job, skills: [{ key: 'typescript', name: 'TypeScript', weight: 2 }], remoteType: 'REMOTE' },
      candidate,
    )
    expect(perfect.score).toBe(100)
  })

  it('uses a neutral skill score when the job lists no skills', () => {
    expect(scoreMatch({ ...job, skills: [] }, candidate).breakdown.skills.score).toBe(0.5)
  })

  it('is deterministic and tagged with the algorithm version', () => {
    expect(scoreMatch(job, candidate)).toEqual(scoreMatch(job, candidate))
    expect(scoreMatch(job, candidate).algorithmVersion).toBe('weighted-v1')
  })
})

describe('experienceFit (placeholder rule, see scorer.ts)', () => {
  it('prefers jobs open to students and fades for more required years', () => {
    expect(experienceFit(null)).toBe(1)
    expect(experienceFit(1)).toBe(1)
    expect(experienceFit(2)).toBe(0.6)
    expect(experienceFit(5)).toBe(0.3)
  })
})
