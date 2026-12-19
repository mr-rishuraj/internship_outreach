/** One problem with one field, returned to the client when input is invalid. */
export interface ErrorDetail {
  path: string
  message: string
}

/**
 * Errors we expect and can describe safely to the client. Anything that is NOT an
 * AppError becomes a generic 500 response, so internal details never leak.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message)
    this.name = new.target.name
  }
}

export class ValidationError extends AppError {
  constructor(details: ErrorDetail[], message = 'One or more fields are invalid.') {
    super(400, 'VALIDATION_FAILED', message, details)
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Sign in to continue.') {
    super(401, 'UNAUTHENTICATED', message)
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do that.') {
    super(403, 'FORBIDDEN', message)
  }
}

/** Used both for missing rows and rows that belong to another user (same answer, on purpose). */
export class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super(404, 'NOT_FOUND', message)
  }
}

export class ConflictError extends AppError {
  constructor(message = 'This conflicts with existing data.', details?: ErrorDetail[]) {
    super(409, 'CONFLICT', message, details)
  }
}

export class ExternalServiceError extends AppError {
  constructor(message = 'An external service is unavailable. Try again shortly.') {
    super(502, 'EXTERNAL_SERVICE_ERROR', message)
  }
}

/** A feature is switched off or not configured yet. Tells the client to try later. */
export class ServiceUnavailableError extends AppError {
  constructor(message = 'This feature is not available yet.') {
    super(503, 'SERVICE_UNAVAILABLE', message)
  }
}
