import pino, { type Logger } from 'pino'
import type { Env } from '../config/env.js'

/**
 * Structured JSON logs in production. Pretty, coloured output in development.
 * Cookies and authorisation headers are redacted if they ever reach a log line.
 */
export function createLogger(env: Pick<Env, 'NODE_ENV' | 'LOG_LEVEL'>): Logger {
  return pino({
    level: env.LOG_LEVEL,
    redact: {
      paths: ['req.headers.cookie', 'req.headers.authorization', '*.password', '*.token', '*.refreshToken'],
      censor: '[redacted]',
    },
    transport: env.NODE_ENV === 'development' ? { target: 'pino-pretty', options: { colorize: true } } : undefined,
  })
}
