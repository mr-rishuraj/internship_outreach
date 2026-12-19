import { describe, expect, it } from 'vitest'
import {
  DEFAULT_JOB_FILTERS,
  countActiveFilters,
  parseJobFilters,
  toJobSearchParams,
  type JobFilters,
} from './filters'

describe('parseJobFilters', () => {
  it('returns defaults for an empty query string', () => {
    expect(parseJobFilters(new URLSearchParams(''))).toEqual(DEFAULT_JOB_FILTERS)
  })

  it('reads every supported parameter', () => {
    const params = new URLSearchParams(
      'q=backend&location=Pune&remote=HYBRID&role=frontend&stipend=20000&skill=React&page=3',
    )
    expect(parseJobFilters(params)).toEqual({
      q: 'backend',
      location: 'Pune',
      remoteType: 'HYBRID',
      roleType: 'frontend',
      stipendMin: 20000,
      skill: 'React',
      page: 3,
    })
  })

  it('falls back to defaults for unknown enum values', () => {
    const filters = parseJobFilters(new URLSearchParams('remote=MARS&role=astronaut'))
    expect(filters.remoteType).toBe('ANY')
    expect(filters.roleType).toBe('ANY')
  })

  it('rejects malformed numbers instead of passing NaN along', () => {
    const filters = parseJobFilters(new URLSearchParams('stipend=abc&page=-2'))
    expect(filters.stipendMin).toBeNull()
    expect(filters.page).toBe(1)
  })

  it('trims whitespace from text fields', () => {
    expect(parseJobFilters(new URLSearchParams('q=%20%20go%20')).q).toBe('go')
  })
})

describe('toJobSearchParams', () => {
  it('produces an empty query string for default filters', () => {
    expect(toJobSearchParams(DEFAULT_JOB_FILTERS).toString()).toBe('')
  })

  it('leaves out defaults and page 1', () => {
    const filters: JobFilters = { ...DEFAULT_JOB_FILTERS, q: 'data', page: 1 }
    expect(toJobSearchParams(filters).toString()).toBe('q=data')
  })

  it('round-trips through parseJobFilters', () => {
    const filters: JobFilters = {
      q: 'ml',
      location: 'Berlin',
      remoteType: 'ONSITE',
      roleType: 'ml',
      stipendMin: 1000,
      skill: 'PyTorch',
      page: 2,
    }
    expect(parseJobFilters(toJobSearchParams(filters))).toEqual(filters)
  })
})

describe('countActiveFilters', () => {
  it('ignores the page number', () => {
    expect(countActiveFilters({ ...DEFAULT_JOB_FILTERS, page: 5 })).toBe(0)
  })

  it('counts each filter that differs from its default', () => {
    expect(
      countActiveFilters({ ...DEFAULT_JOB_FILTERS, q: 'go', remoteType: 'REMOTE', stipendMin: 10000 }),
    ).toBe(3)
  })
})
