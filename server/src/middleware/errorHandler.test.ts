import { describe, expect, it } from 'vitest'
import express from 'express'
import request from 'supertest'
import pino from 'pino'
import { errorHandler } from './errorHandler.js'
import { ConflictError } from '../utils/errors.js'

const logger = pino({ level: 'silent' })

function buildApp() {
  const app = express()
  app.get('/boom', () => {
    throw new Error('database password is hunter2')
  })
  app.get('/conflict', () => {
    throw new ConflictError('Company already exists.', [{ path: 'body.name', message: 'Duplicate' }])
  })
  app.use(errorHandler(logger))
  return app
}

describe('errorHandler', () => {
  it('hides the message of an unexpected error and returns INTERNAL_ERROR', async () => {
    const response = await request(buildApp()).get('/boom')

    expect(response.status).toBe(500)
    expect(response.body.error.code).toBe('INTERNAL_ERROR')
    expect(JSON.stringify(response.body)).not.toContain('hunter2')
    expect(response.body.error.stack).toBeUndefined()
  })

  it('maps an AppError to its status, code and details', async () => {
    const response = await request(buildApp()).get('/conflict')

    expect(response.status).toBe(409)
    expect(response.body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'Company already exists.',
      details: [{ path: 'body.name', message: 'Duplicate' }],
    })
  })
})
