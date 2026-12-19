import type { PublicUser } from '../modules/auth/auth.service.js'

// Adds our own fields to Express's Request type, so every handler can read them.
declare global {
  namespace Express {
    interface Request {
      /** Unique ID for this request. Included in logs and error responses. */
      requestId: string
      /** The signed-in user. Only set on routes that passed requireAuth. */
      user?: PublicUser
    }
  }
}

export {}
