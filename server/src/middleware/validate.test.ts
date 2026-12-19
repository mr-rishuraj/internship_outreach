import { describe, expect, it } from 'vitest'
import express from 'express'
import request from 'supertest'
import pino from 'pino'
import { z } from 'zod'
import { validate } from './validate.js'
import { errorHandler } from './errorHandler.js'

const logger = pino({ level: 'silent' })

function buildApp() {
  const app = express()
  app.use(express.json())
  app.post(
    '/items',
    validate({
      body: z.object({ name: z.string().trim().min(1, 'Name is required.') }),
      query: z.object({ page: z.coerce.number().int().min(1) }),
    }),
    (req, res) => {
      res.json({ body: req.body, query: res.locals.validatedQuery })
    },
  )
  app.use(errorHandler(logger))
  return app
}

describe('validate middleware', () => {
  it('passes valid input and exposes the parsed values', async () => {
    const response = await request(buildApp()).post('/items?page=2').send({ name: '  Widget  ' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ body: { name: 'Widget' }, query: { page: 2 } })
  })

  it('returns one detail per invalid field with its location', async () => {
    const response = await request(buildApp()).post('/items?page=0').send({ name: '' })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([
        { path: 'body.name', message: 'Name is required.' },
        expect.objectContaining({ path: 'query.page' }),
      ]),
    )
  })
})
