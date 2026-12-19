import { describe, expect, it } from 'vitest'
import { evaluateRole, evaluateStartup, extractSkills, parseYcBatchYear } from './startupFilter.js'
import { DEFAULT_FILTER_CONFIG, type IngestionFilterConfig } from './types.js'

const config2026: IngestionFilterConfig = {
  ...DEFAULT_FILTER_CONFIG,
  maxAgeYears: 6,
  minTeamSize: 5,
  maxTeamSize: 250,
  referenceYear: 2026,
}

describe('parseYcBatchYear', () => {
  it('parses short and full YC batch labels', () => {
    expect(parseYcBatchYear('S24')).toBe(2024)
    expect(parseYcBatchYear('W21')).toBe(2021)
    expect(parseYcBatchYear('YC F25')).toBe(2025)
    expect(parseYcBatchYear('Summer 2023')).toBe(2023)
    expect(parseYcBatchYear('W09')).toBe(2009)
    expect(parseYcBatchYear(null)).toBeNull()
  })
})

describe('evaluateStartup (5-7 year Goldilocks benchmark)', () => {
  it('accepts a recently funded right-sized startup (2023, 35 people, SEED)', () => {
    const res = evaluateStartup({ name: 'SafetyKit', batch: 'S23', teamSize: 35, stage: 'SEED' }, config2026)
    expect(res.ok).toBe(true)
  })

  it('rejects a 15-year-old legacy YC company (W09)', () => {
    const res = evaluateStartup({ name: 'Stripe', batch: 'W09', teamSize: 100, stage: 'GROWTH' }, config2026)
    expect(res.ok).toBe(false)
  })

  it('rejects a 2-person team too small to hire interns', () => {
    const res = evaluateStartup({ name: 'TinyAI', batch: 'W26', teamSize: 2, stage: 'PRE_SEED' }, config2026)
    expect(res.ok).toBe(false)
  })

  it('rejects a 900-person late-stage company', () => {
    const res = evaluateStartup({ name: 'BigCorp', foundedYear: 2022, teamSize: 900, stage: 'GROWTH' }, config2026)
    expect(res.ok).toBe(false)
  })

  it('rejects PUBLIC companies regardless of age', () => {
    const res = evaluateStartup({ name: 'PublicCo', foundedYear: 2023, teamSize: 120, stage: 'PUBLIC' }, config2026)
    expect(res.ok).toBe(false)
  })
})

describe('evaluateRole', () => {
  const startup = { name: 'Reacher', batch: 'S25', teamSize: 15, stage: 'SEED' as const }

  it('accepts software engineering internships', () => {
    const res = evaluateRole(
      {
        externalId: '1',
        startup,
        title: 'Full Stack Software Engineer Intern',
        description: 'Build React, TypeScript, Node.js, and PostgreSQL features.',
        location: 'Remote',
        applyUrl: 'https://example.com/apply/1',
        sourceUrl: 'https://example.com/jobs/1',
      },
      config2026,
    )
    expect(res).toEqual({ ok: true, employmentType: 'INTERNSHIP' })
  })

  it('rejects senior / staff roles', () => {
    const res = evaluateRole(
      {
        externalId: '2',
        startup,
        title: 'Senior Staff Backend Engineer',
        description: 'New grads welcome? No, 8+ years required.',
        location: 'SF',
        applyUrl: 'https://example.com/apply/2',
        sourceUrl: 'https://example.com/jobs/2',
      },
      config2026,
    )
    expect(res.ok).toBe(false)
  })

  it('extracts stack skills cleanly', () => {
    expect(extractSkills('TypeScript, React.js, Node.js, Express, PostgreSQL, Prisma, Tailwind CSS')).toEqual([
      'React',
      'TypeScript',
      'Node.js',
      'Express',
      'PostgreSQL',
      'Prisma',
      'Tailwind CSS',
    ])
  })
})
