import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library'
import { ExternalServiceError } from '../../utils/errors.js'
import type { GoogleConfig } from './config.js'

/** What we learn about the person who signed in. Only identity, no Google data beyond it. */
export interface GoogleProfile {
  /** Google's stable account ID. Use this to recognise the same person later. */
  sub: string
  email: string
  emailVerified: boolean
  name?: string
  avatarUrl?: string
}

/** The part of Google's OAuth flow that the rest of the app depends on. Easy to fake in tests. */
export interface GoogleGateway {
  authorizationUrl(state: string, codeChallenge: string): string
  exchangeCode(code: string, codeVerifier: string): Promise<GoogleProfile>
}

// Identity only. Gmail access is requested separately, in Stage 3.1.
const IDENTITY_SCOPES = ['openid', 'email', 'profile']

export function createGoogleGateway(config: GoogleConfig): GoogleGateway {
  const client = () =>
    new OAuth2Client({
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      redirectUri: config.redirectUri,
    })

  return {
    authorizationUrl(state, codeChallenge) {
      return client().generateAuthUrl({
        access_type: 'online',
        scope: IDENTITY_SCOPES,
        state,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
        prompt: 'select_account',
      })
    },

    async exchangeCode(code, codeVerifier) {
      const oauth = client()
      const { tokens } = await oauth.getToken({ code, codeVerifier })
      if (!tokens.id_token) throw new ExternalServiceError()

      // Checks the ID token's signature, issuer, audience and expiry before we trust it.
      const ticket = await oauth.verifyIdToken({ idToken: tokens.id_token, audience: config.clientId })
      const payload = ticket.getPayload()
      if (!payload?.sub || !payload.email) throw new ExternalServiceError()

      return {
        sub: payload.sub,
        email: payload.email,
        emailVerified: payload.email_verified === true,
        name: payload.name,
        avatarUrl: payload.picture,
      }
    },
  }
}
