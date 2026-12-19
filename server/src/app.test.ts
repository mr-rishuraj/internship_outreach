import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { buildTestApp, FRONTEND } from './test/testApp.js'

const { app, db } = buildTestApp()
afterAll(async () => {
  await db.$disconnect()
})

describe('GET /api/v1/health', () => {
  it('returns the success envelope with a request ID', async () => {
    const response = await request(app).get('/api/v1/health')

    expect(response.status).toBe(200)
    expect(response.body.data.status).toBe('ok')
    expect(response.body.data.uptimeSeconds).toBeTypeOf('number')
    expect(response.body.meta.requestId).toMatch(/^req_[0-9a-f-]{36}$/)
  })

  it('echoes the same request ID in the X-Request-Id header', async () => {
    const response = await request(app).get('/api/v1/health')
    expect(response.headers['x-request-id']).toBe(response.body.meta.requestId)
  })

  it('sends security headers and hides the framework name', async () => {
    const response = await request(app).get('/api/v1/health')
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['x-powered-by']).toBeUndefined()
  })
})

describe('error responses', () => {
  it('returns NOT_FOUND in the error envelope for an unknown route', async () => {
    const response = await request(app).get('/api/v1/does-not-exist')

    expect(response.status).toBe(404)
    expect(response.body.error.code).toBe('NOT_FOUND')
    expect(response.body.error.requestId).toMatch(/^req_/)
  })

  it('returns INVALID_JSON for a malformed request body', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Origin', FRONTEND)
      .set('Content-Type', 'application/json')
      .send('{"broken":')

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_JSON')
  })

  it('returns PAYLOAD_TOO_LARGE when the body exceeds the limit', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Origin', FRONTEND)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ text: 'x'.repeat(200_000) }))

    expect(response.status).toBe(413)
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE')
  })
})
