import { describe, expect, it } from 'vitest'
import pino from 'pino'
import request from 'supertest'
import { buildTestApp } from '../test/testApp.js'

/** Collects every log line written by the logger, so the test can read it back. */
function captureLogs() {
  const lines: Array<Record<string, unknown>> = []
  const stream = { write: (line: string) => lines.push(JSON.parse(line) as Record<string, unknown>) }
  return { lines, logger: pino({ level: 'info' }, stream) }
}

describe('request logger', () => {
  it('logs the full path of a routed request, with its request ID and status', async () => {
    const { lines, logger } = captureLogs()
    const { app, db } = buildTestApp({ logger })

    const response = await request(app).get('/api/v1/health')

    const entry = lines.find((line) => line.msg === 'request completed')
    expect(entry).toBeDefined()
    await db.$disconnect()
    expect(entry).toMatchObject({
      path: '/api/v1/health',
      method: 'GET',
      status: 200,
      requestId: response.body.meta.requestId,
    })
  })
})
