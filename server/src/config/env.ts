import { z } from 'zod'

/**
 * Environment configuration. Parsed once at startup. If a value is missing or
 * wrong, the server refuses to start and says exactly which setting to fix.
 */
const postgresUrl = z
  .string()
  .refine((value) => /^postgres(ql)?:\/\//.test(value), 'must start with postgresql://')

/** "a@x.com, b@y.com" -> ["a@x.com", "b@y.com"], lower-cased. */
const emailList = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  )

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: postgresUrl,
  FRONTEND_ORIGIN: z.url().default('http://localhost:5173'),

  // Google sign-in. Optional until the OAuth client is created (see docs/GOOGLE_OAUTH_SETUP.md).
  // Without them the login endpoint answers 503 and the rest of the app still runs.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.url().optional(),

  /** Only these Google accounts may sign in. Comma-separated. */
  ALLOWED_EMAILS: emailList,

  /** Where uploaded resume PDFs are kept in development. Relative to the server folder. */
  UPLOAD_DIR: z.string().default('uploads'),

  // Gemini (AI resume extraction). Optional: without a key, uploads still work and
  // the extraction step is skipped, so the sections are filled in by hand.
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
})

export type Env = z.infer<typeof envSchema>

export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source)
  if (!result.success) {
    const lines = result.error.issues.map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    throw new ConfigError(`Invalid environment configuration:\n${lines.join('\n')}`)
  }
  return result.data
}
