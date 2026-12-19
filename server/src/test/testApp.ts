import pino, { type Logger } from 'pino'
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

export function buildTestApp(options: { env?: Env; google?: GoogleGateway | null; logger?: Logger } = {}) {
  const env = options.env ?? testEnv()
  const db: PrismaClient = createPrismaClient(env.DATABASE_URL)
  const logger = options.logger ?? pino({ level: 'silent' })
  const app = createApp({ env, logger, db, google: options.google ?? null })
  return { app, db, env }
}
