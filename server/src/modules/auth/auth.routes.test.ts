import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import request from 'supertest'
import { buildTestApp, fakeGoogle, FRONTEND } from '../../test/testApp.js'
import { resetDatabase } from '../../test/resetDatabase.js'
import { testEnv } from '../../test/testEnv.js'
import { SESSION_COOKIE, STATE_COOKIE } from '../../utils/cookies.js'
import { encodeOAuthState } from '../../utils/oauthState.js'

const google = fakeGoogle({
  'code-owner': { sub: 'sub-owner', email: 'owner@example.com', name: 'Owner' },
  'code-stranger': { sub: 'sub-stranger', email: 'stranger@example.com' },
})

const { app, db } = buildTestApp({ google })

beforeEach(async () => {
  await resetDatabase(db)
})

afterAll(async () => {
  await db.$disconnect()
})

/** Reads one cookie's value out of a response's Set-Cookie headers. */
function cookieValue(setCookie: string[] | string | undefined, name: string): string | undefined {
  const headers = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : []
  const header = headers.find((line) => line.startsWith(`${name}=`))
  return header?.split(';')[0].slice(name.length + 1)
}

/** Runs the login step and returns the state cookie that the browser would hold. */
async function startLogin() {
  const response = await request(app).get('/api/v1/auth/google/login')
  const stateCookie = cookieValue(response.headers['set-cookie'], STATE_COOKIE)
  if (!stateCookie) throw new Error('login did not set the state cookie')
  const state = new URL(response.headers.location).searchParams.get('state')
  return { response, stateCookie, state }
}

describe('GET /auth/google/login', () => {
  it('redirects to Google and sets a short-lived, HttpOnly state cookie', async () => {
    const { response, stateCookie, state } = await startLogin()

    expect(response.status).toBe(302)
    expect(response.headers.location).toMatch(/^https:\/\/accounts\.google\.com\//)
    expect(state).toBeTruthy()
    expect(stateCookie).toBeTruthy()
    expect(String(response.headers['set-cookie'])).toMatch(/HttpOnly/i)
    expect(String(response.headers['set-cookie'])).toMatch(/SameSite=Lax/i)
  })

  it('answers 503 when Google sign-in is not configured', async () => {
    const env = testEnv({ GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '' })
    const unconfigured = buildTestApp({ env, google: null })
    const response = await request(unconfigured.app).get('/api/v1/auth/google/login')

    expect(response.status).toBe(503)
    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE')
    await unconfigured.db.$disconnect()
  })
})

describe('GET /auth/google/callback', () => {
  it('signs the owner in: sets the session cookie and redirects to the app', async () => {
    const { stateCookie, state } = await startLogin()

    const response = await request(app)
      .get(`/api/v1/auth/google/callback?code=code-owner&state=${state}`)
      .set('Cookie', `${STATE_COOKIE}=${stateCookie}`)

    expect(response.status).toBe(302)
    expect(response.headers.location).toBe(`${FRONTEND}/`)
    const session = cookieValue(response.headers['set-cookie'], SESSION_COOKIE)
    expect(session).toBeTruthy()
    expect(String(response.headers['set-cookie'])).toMatch(/HttpOnly/i)
  })

  it('rejects a callback whose state does not match the cookie', async () => {
    const { stateCookie } = await startLogin()

    const response = await request(app)
      .get('/api/v1/auth/google/callback?code=code-owner&state=forged-state-value-123')
      .set('Cookie', `${STATE_COOKIE}=${stateCookie}`)

    expect(response.headers.location).toBe(`${FRONTEND}/login?error=invalid_state`)
    expect(cookieValue(response.headers['set-cookie'], SESSION_COOKIE)).toBeUndefined()
  })

  it('rejects a callback with no state cookie at all', async () => {
    const response = await request(app).get('/api/v1/auth/google/callback?code=code-owner&state=anything-goes-here-1')
    expect(response.headers.location).toBe(`${FRONTEND}/login?error=invalid_state`)
  })

  it('does not sign in an account that is not on the allow-list', async () => {
    const stateValue = 'state-value-long-enough-1'
    const cookie = encodeOAuthState({ state: stateValue, verifier: 'v'.repeat(43) })

    const response = await request(app)
      .get(`/api/v1/auth/google/callback?code=code-stranger&state=${stateValue}`)
      .set('Cookie', `${STATE_COOKIE}=${cookie}`)

    expect(response.headers.location).toBe(`${FRONTEND}/login?error=not_allowed`)
    expect(cookieValue(response.headers['set-cookie'], SESSION_COOKIE)).toBeUndefined()
    expect(await db.user.count()).toBe(0)
  })

  it('reports when the user cancelled at Google', async () => {
    const response = await request(app).get('/api/v1/auth/google/callback?error=access_denied')
    expect(response.headers.location).toBe(`${FRONTEND}/login?error=google_denied`)
  })
})

describe('session endpoints', () => {
  async function signIn(): Promise<string> {
    const { stateCookie, state } = await startLogin()
    const response = await request(app)
      .get(`/api/v1/auth/google/callback?code=code-owner&state=${state}`)
      .set('Cookie', `${STATE_COOKIE}=${stateCookie}`)
    const session = cookieValue(response.headers['set-cookie'], SESSION_COOKIE)
    if (!session) throw new Error('sign-in did not set a session')
    return session
  }

  it('GET /auth/me returns 401 without a session', async () => {
    const response = await request(app).get('/api/v1/auth/me')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('GET /auth/me returns only the public user fields', async () => {
    const session = await signIn()
    const response = await request(app).get('/api/v1/auth/me').set('Cookie', `${SESSION_COOKIE}=${session}`)

    expect(response.status).toBe(200)
    expect(response.body.data).toEqual({
      id: expect.any(String),
      email: 'owner@example.com',
      name: 'Owner',
      avatarUrl: null,
    })
    expect(JSON.stringify(response.body)).not.toMatch(/tokenHash|googleSub/)
  })

  it('POST /auth/logout without the Origin header is refused', async () => {
    const session = await signIn()
    const response = await request(app).post('/api/v1/auth/logout').set('Cookie', `${SESSION_COOKIE}=${session}`)

    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('FORBIDDEN_ORIGIN')
  })

  it('POST /auth/logout ends the session and clears the cookie', async () => {
    const session = await signIn()
    const logout = await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', FRONTEND)
      .set('Cookie', `${SESSION_COOKIE}=${session}`)

    expect(logout.status).toBe(200)
    expect(cookieValue(logout.headers['set-cookie'], SESSION_COOKIE)).toBe('')

    const after = await request(app).get('/api/v1/auth/me').set('Cookie', `${SESSION_COOKIE}=${session}`)
    expect(after.status).toBe(401)
  })
})
