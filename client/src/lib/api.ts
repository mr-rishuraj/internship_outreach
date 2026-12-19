/**
 * The one place the frontend calls the API. Unwraps the server's envelope:
 * success returns `data`; failure throws an ApiError carrying the server's code and message.
 */
export interface ApiErrorDetail {
  path: string
  message: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiErrorDetail[]

  constructor(status: number, code: string, message: string, details: ApiErrorDetail[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      // JSON bodies are declared as JSON. FormData (file uploads) sets its own multipart type.
      ...(typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  })

  const body = (await response.json().catch(() => null)) as
    | { data?: T; error?: { code: string; message: string; details?: ApiErrorDetail[] } }
    | null

  if (!response.ok || !body || body.error) {
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'UNKNOWN_ERROR',
      body?.error?.message ?? 'Something went wrong. Please try again.',
      body?.error?.details ?? [],
    )
  }
  return body.data as T
}
