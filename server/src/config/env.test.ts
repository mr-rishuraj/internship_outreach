import { describe, expect, it } from 'vitest'
import { ConfigError, loadEnv } from './env.js'

const valid = { DATABASE_URL: 'postgresql://localhost:5432/test' }

describe('loadEnv', () => {
  it('applies defaults for optional settings', () => {
    const env = loadEnv(valid)
    expect(env.PORT).toBe(4000)
    expect(env.NODE_ENV).toBe('development')
    expect(env.LOG_LEVEL).toBe('info')
  })

  it('converts PORT from a string', () => {
    expect(loadEnv({ ...valid, PORT: '5050' }).PORT).toBe(5050)
  })

  it('names the missing setting when DATABASE_URL is absent', () => {
    expect(() => loadEnv({})).toThrowError(ConfigError)
    expect(() => loadEnv({})).toThrowError(/DATABASE_URL/)
  })

  it('rejects a database URL with the wrong scheme', () => {
    expect(() => loadEnv({ DATABASE_URL: 'mysql://localhost/x' })).toThrowError(/must start with postgresql:\/\//)
  })

  it('rejects a port outside the valid range', () => {
    expect(() => loadEnv({ ...valid, PORT: '70000' })).toThrowError(/PORT/)
  })
})
