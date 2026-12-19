import { describe, expect, it } from 'vitest'
import { loadEnv } from '../../config/env.js'
import { getGoogleConfig } from './config.js'

const base = { DATABASE_URL: 'postgresql://localhost:5432/x' }

describe('getGoogleConfig', () => {
  it('returns null until all three Google settings are present', () => {
    expect(getGoogleConfig(loadEnv(base))).toBeNull()
    expect(
      getGoogleConfig(
        loadEnv({ ...base, GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'secret' }),
      ),
    ).toBeNull()
  })

  it('returns the settings when complete', () => {
    const config = getGoogleConfig(
      loadEnv({
        ...base,
        GOOGLE_CLIENT_ID: 'id',
        GOOGLE_CLIENT_SECRET: 'secret',
        GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/v1/auth/google/callback',
      }),
    )
    expect(config).toEqual({
      clientId: 'id',
      clientSecret: 'secret',
      redirectUri: 'http://localhost:5173/api/v1/auth/google/callback',
    })
  })
})
