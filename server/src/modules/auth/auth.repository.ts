import type { PrismaClient } from '../../generated/prisma/client.js'

/**
 * All database access for sign-in lives here. Nothing else in the module
 * talks to Prisma directly, so the service stays easy to test.
 */
export function createAuthRepository(db: PrismaClient) {
  return {
    /** Creates the user on first sign-in, and refreshes name, email and avatar on later ones. */
    upsertGoogleUser(data: { googleSub: string; email: string; name?: string; avatarUrl?: string }) {
      return db.user.upsert({
        where: { googleSub: data.googleSub },
        create: data,
        update: { email: data.email, name: data.name, avatarUrl: data.avatarUrl },
      })
    },

    createSession(data: { userId: string; tokenHash: string; expiresAt: Date; userAgent?: string }) {
      return db.session.create({ data })
    },

    /** Finds a session that exists and has not expired, with its user. */
    findActiveSession(tokenHash: string, now: Date) {
      return db.session.findFirst({
        where: { tokenHash, expiresAt: { gt: now } },
        include: { user: true },
      })
    },

    deleteSession(tokenHash: string) {
      return db.session.deleteMany({ where: { tokenHash } })
    },
  }
}

export type AuthRepository = ReturnType<typeof createAuthRepository>
