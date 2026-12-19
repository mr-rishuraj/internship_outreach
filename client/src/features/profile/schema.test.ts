import { describe, expect, it } from 'vitest'
import { profileSchema } from './schema'

const valid = {
  headline: '  Backend student  ',
  location: 'Pune',
  preferredRoleTypes: 'backend, fullstack',
  remotePreference: 'HYBRID',
  minStipendMonthly: '20000',
}

describe('profileSchema', () => {
  it('trims text and converts the form strings into API values', () => {
    const result = profileSchema.safeParse(valid)
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.headline).toBe('Backend student')
      expect(result.data.preferredRoleTypes).toEqual(['backend', 'fullstack'])
      expect(result.data.minStipendMonthly).toBe(20000)
    }
  })

  it('treats an empty stipend as null', () => {
    const result = profileSchema.safeParse({ ...valid, minStipendMonthly: '' })
    expect(result.success && result.data.minStipendMonthly).toBeNull()
  })

  it('rejects commas and decimals in the stipend', () => {
    expect(profileSchema.safeParse({ ...valid, minStipendMonthly: '20,000' }).success).toBe(false)
    expect(profileSchema.safeParse({ ...valid, minStipendMonthly: '1.5' }).success).toBe(false)
  })

  it('rejects unknown role types', () => {
    expect(profileSchema.safeParse({ ...valid, preferredRoleTypes: 'astronaut' }).success).toBe(false)
  })

  it('allows at most five role types', () => {
    expect(profileSchema.safeParse({ ...valid, preferredRoleTypes: 'backend,frontend,data,ml,devops,security' }).success).toBe(false)
  })
})
