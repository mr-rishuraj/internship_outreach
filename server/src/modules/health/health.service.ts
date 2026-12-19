import { APP_VERSION } from '../../config/app.js'

export interface HealthStatus {
  status: 'ok'
  version: string
  uptimeSeconds: number
  timestamp: string
}

/** Business logic for the health check. No I/O, so it is trivial to test. */
export function getHealth(now: Date = new Date()): HealthStatus {
  return {
    status: 'ok',
    version: APP_VERSION,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: now.toISOString(),
  }
}
