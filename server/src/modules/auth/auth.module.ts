import { Router } from 'express'
import type { Logger } from 'pino'
import type { Env } from '../../config/env.js'
import type { PrismaClient } from '../../generated/prisma/client.js'
import type { GoogleGateway } from '../../integrations/google/oauth.js'
import { ServiceUnavailableError } from '../../utils/errors.js'
import { createAuthRepository } from './auth.repository.js'
import { createAuthService, type AuthService } from './auth.service.js'
import { createRequireAuth } from './auth.middleware.js'
import { currentUser, googleCallback, googleLogin, logout } from './auth.controller.js'

export interface AuthModule {
  router: Router
  service: AuthService
  requireAuth: ReturnType<typeof createRequireAuth>
}

/**
 * Wires the auth pieces together. This is the only place that knows about all of them.
 * `google` is null when the OAuth client is not configured yet.
 */
export function createAuthModule(deps: { env: Env; logger: Logger; db: PrismaClient; google: GoogleGateway | null }): AuthModule {
  // Until Google is configured, every call to the gateway reports "unavailable".
  const unavailable: GoogleGateway = {
    authorizationUrl: () => {
      throw new ServiceUnavailableError('Google sign-in is not configured yet.')
    },
    exchangeCode: () => {
      throw new ServiceUnavailableError('Google sign-in is not configured yet.')
    },
  }

  const service = createAuthService({
    repo: createAuthRepository(deps.db),
    google: deps.google ?? unavailable,
    allowedEmails: deps.env.ALLOWED_EMAILS,
  })

  const controllerDeps = {
    env: deps.env,
    logger: deps.logger,
    service,
    googleConfigured: deps.google !== null,
  }
  const requireAuth = createRequireAuth(service)

  const router = Router()
  router.get('/google/login', googleLogin(controllerDeps))
  router.get('/google/callback', googleCallback(controllerDeps))
  router.get('/me', requireAuth, currentUser())
  router.post('/logout', logout(controllerDeps))

  return { router, service, requireAuth }
}
