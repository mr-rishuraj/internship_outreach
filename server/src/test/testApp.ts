import pino, { type Logger } from 'pino'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { ResumeExtractor } from '../integrations/gemini/resumeExtractor.js'
import { createApp } from '../app.js'
import type { Env } from '../config/env.js'
import type { GoogleGateway } from '../integrations/google/oauth.js'
import { createPrismaClient } from '../lib/prisma.js'
import { testEnv } from './testEnv.js'
import type { PrismaClient } from '../generated/prisma/client.js'

export const FRONTEND = 'http://localhost:5173'

/** A fake of Google: the "authorisation code" is simply the email address it stands for. */
export function fakeGoogle(
  profiles: Record<string, { sub: string; email: string; emailVerified?: boolean; name?: string }>,
): GoogleGateway {
  return {
    authorizationUrl: (state, challenge) =>
      `https://accounts.google.com/o/oauth2/v2/auth?state=${state}&code_challenge=${challenge}`,
    exchangeCode: async (code) => {
      const profile = profiles[code]
      if (!profile) throw new Error(`fake google: unknown code ${code}`)
      return { emailVerified: true, ...profile }
    },
  }
}

export const FAKE_EXTRACTION = {
  skills: ['React', 'Node.js'],
  projects: [{ name: 'Realtime chat', description: 'WebSocket service', technologies: ['Redis'], url: '' }],
}

/** Fake Gemini: returns a fixed extraction, so tests never call the real API. */
export const fakeExtractor: ResumeExtractor = { extract: async () => FAKE_EXTRACTION }

export function buildTestApp(
  options: { env?: Env; google?: GoogleGateway | null; logger?: Logger; extractor?: ResumeExtractor | null } = {},
) {
  // Each test run stores uploads in its own temporary folder.
  const env = options.env ?? testEnv({ UPLOAD_DIR: mkdtempSync(join(tmpdir(), 'resume-test-')) })
  const db: PrismaClient = createPrismaClient(env.DATABASE_URL)
  const logger = options.logger ?? pino({ level: 'silent' })
  const app = createApp({
    env,
    logger,
    db,
    google: options.google ?? null,
    extractor: options.extractor === undefined ? fakeExtractor : options.extractor,
  })
  return { app, db, env }
}

/**
 * Creates a user and a session straight in the database and returns the cookie header.
 * Lets route tests run as a signed-in user without going through Google.
 */
export async function signedInAs(db: PrismaClient, email: string): Promise<string> {
  const user = await db.user.upsert({
    where: { email },
    create: { email, googleSub: `test-sub-${email}` },
    update: {},
  })
  const token = randomBytes(32).toString('base64url')
  await db.session.create({
    data: {
      userId: user.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
    },
  })
  return `sid=${token}`
}
