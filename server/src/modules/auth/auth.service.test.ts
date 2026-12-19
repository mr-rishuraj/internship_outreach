import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createAuthRepository } from './auth.repository.js'
import { createAuthService, SESSION_TTL_MS } from './auth.service.js'
import { createPrismaClient } from '../../lib/prisma.js'
import { testEnv } from '../../test/testEnv.js'
import { resetDatabase } from '../../test/resetDatabase.js'
import { sha256 } from '../../utils/crypto.js'
import type { GoogleGateway } from '../../integrations/google/oauth.js'

const db = createPrismaClient(testEnv().DATABASE_URL)
const unusedGoogle: GoogleGateway = {
  authorizationUrl: () => '',
  exchangeCode: async () => {
    throw new Error('not used')
  },
}

function buildService(now: Date = new Date()) {
  return createAuthService({
    repo: createAuthRepository(db),
    google: unusedGoogle,
    allowedEmails: ['owner@example.com'],
    now: () => now,
  })
}

const owner = { sub: 'google-sub-owner', email: 'Owner@Example.com', emailVerified: true, name: 'Owner' }

beforeEach(async () => {
  await resetDatabase(db)
})

afterAll(async () => {
  await db.$disconnect()
})

describe('sign-in rules', () => {
  it('signs in the allowed owner and returns a session token', async () => {
    const result = await buildService().signInWithProfile(owner)

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.user.email).toBe('owner@example.com')
    expect(result.sessionToken.length).toBeGreaterThan(40)
  })

  it('refuses an account that is not on the allow-list', async () => {
    const result = await buildService().signInWithProfile({ ...owner, email: 'stranger@example.com' })
    expect(result).toEqual({ ok: false, reason: 'not_allowed' })
    expect(await db.user.count()).toBe(0)
  })

  it('refuses an unverified Google email', async () => {
    const result = await buildService().signInWithProfile({ ...owner, emailVerified: false })
    expect(result).toEqual({ ok: false, reason: 'email_not_verified' })
  })

  it('stores only a hash of the session token, never the token itself', async () => {
    const result = await buildService().signInWithProfile(owner)
    if (!result.ok) throw new Error('expected sign-in to succeed')

    const sessions = await db.session.findMany()
    expect(sessions).toHaveLength(1)
    expect(sessions[0].tokenHash).toBe(sha256(result.sessionToken))
    expect(sessions[0].tokenHash).not.toBe(result.sessionToken)
  })

  it('reuses the same user record on a second sign-in', async () => {
    const service = buildService()
    await service.signInWithProfile(owner)
    await service.signInWithProfile({ ...owner, name: 'Renamed' })

    expect(await db.user.count()).toBe(1)
    expect((await db.user.findFirstOrThrow()).name).toBe('Renamed')
  })
})

describe('sessions', () => {
  it('finds the user for a valid token and nothing for an unknown one', async () => {
    const service = buildService()
    const result = await service.signInWithProfile(owner)
    if (!result.ok) throw new Error('expected sign-in to succeed')

    expect((await service.getUserForToken(result.sessionToken))?.email).toBe('owner@example.com')
    expect(await service.getUserForToken('not-a-real-token')).toBeNull()
  })

  it('treats a session as expired after its lifetime', async () => {
    const signedInAt = new Date('2026-12-01T00:00:00Z')
    const result = await buildService(signedInAt).signInWithProfile(owner)
    if (!result.ok) throw new Error('expected sign-in to succeed')

    const later = new Date(signedInAt.getTime() + SESSION_TTL_MS + 1000)
    expect(await buildService(later).getUserForToken(result.sessionToken)).toBeNull()
  })

  it('ends a session on sign-out', async () => {
    const service = buildService()
    const result = await service.signInWithProfile(owner)
    if (!result.ok) throw new Error('expected sign-in to succeed')

    await service.signOut(result.sessionToken)
    expect(await service.getUserForToken(result.sessionToken)).toBeNull()
  })
})
