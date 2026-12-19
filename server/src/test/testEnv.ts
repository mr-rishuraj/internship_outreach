import { loadEnv, type Env } from '../config/env.js'

/**
 * Settings for tests. Uses the separate test database (DATABASE_URL_TEST), so tests
 * never touch development data. Google values are fake; the gateway is replaced in tests.
 */
export function testEnv(overrides: NodeJS.ProcessEnv = {}): Env {
  const databaseUrl = process.env.DATABASE_URL_TEST
  if (!databaseUrl) {
    throw new Error('DATABASE_URL_TEST is not set. Add it to server/.env (see .env.example).')
  }
  return loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    DATABASE_URL: databaseUrl,
    FRONTEND_ORIGIN: 'http://localhost:5173',
    ALLOWED_EMAILS: 'owner@example.com',
    GOOGLE_CLIENT_ID: 'test-client-id',
    GOOGLE_CLIENT_SECRET: 'test-client-secret',
    GOOGLE_REDIRECT_URI: 'http://localhost:5173/api/v1/auth/google/callback',
    ...overrides,
  })
}
