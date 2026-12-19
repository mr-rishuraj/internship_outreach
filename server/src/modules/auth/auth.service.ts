import type { User } from '../../generated/prisma/client.js'
import type { GoogleGateway, GoogleProfile } from '../../integrations/google/oauth.js'
import { randomToken, sha256 } from '../../utils/crypto.js'
import type { AuthRepository } from './auth.repository.js'

export const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000

/** The only user fields that may leave the server. */
export interface PublicUser {
  id: string
  email: string
  name: string | null
  avatarUrl: string | null
}

export type SignInFailure = 'email_not_verified' | 'not_allowed'
export type SignInResult = { ok: true; sessionToken: string; user: PublicUser } | { ok: false; reason: SignInFailure }

export interface AuthServiceDeps {
  repo: AuthRepository
  google: GoogleGateway
  allowedEmails: string[]
  now?: () => Date
}

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, name: user.name, avatarUrl: user.avatarUrl }
}

/**
 * Sign-in rules. The session token is random; only its hash is stored, so a
 * database leak does not give anyone a working login.
 */
export function createAuthService(deps: AuthServiceDeps) {
  const now = deps.now ?? (() => new Date())

  async function signInWithProfile(profile: GoogleProfile, userAgent?: string): Promise<SignInResult> {
    if (!profile.emailVerified) return { ok: false, reason: 'email_not_verified' }

    const email = profile.email.toLowerCase()
    if (!deps.allowedEmails.includes(email)) return { ok: false, reason: 'not_allowed' }

    const user = await deps.repo.upsertGoogleUser({
      googleSub: profile.sub,
      email,
      name: profile.name,
      avatarUrl: profile.avatarUrl,
    })

    const sessionToken = randomToken()
    await deps.repo.createSession({
      userId: user.id,
      tokenHash: sha256(sessionToken),
      expiresAt: new Date(now().getTime() + SESSION_TTL_MS),
      userAgent,
    })

    return { ok: true, sessionToken, user: toPublicUser(user) }
  }

  return {
    authorizationUrl(state: string, codeChallenge: string): string {
      return deps.google.authorizationUrl(state, codeChallenge)
    },

    async completeGoogleLogin(code: string, codeVerifier: string, userAgent?: string): Promise<SignInResult> {
      const profile = await deps.google.exchangeCode(code, codeVerifier)
      return signInWithProfile(profile, userAgent)
    },

    signInWithProfile,

    async getUserForToken(sessionToken: string): Promise<PublicUser | null> {
      const session = await deps.repo.findActiveSession(sha256(sessionToken), now())
      return session ? toPublicUser(session.user) : null
    },

    async signOut(sessionToken: string): Promise<void> {
      await deps.repo.deleteSession(sha256(sessionToken))
    },
  }
}

export type AuthService = ReturnType<typeof createAuthService>
