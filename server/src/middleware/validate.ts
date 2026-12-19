import type { RequestHandler } from 'express'
import type { ZodType } from 'zod'
import { ValidationError, type ErrorDetail } from '../utils/errors.js'

interface Schemas {
  body?: ZodType
  query?: ZodType
  params?: ZodType
}

/**
 * Checks request input against Zod schemas.
 *  - body: the parsed (cleaned) value replaces req.body.
 *  - query and params: Express 5 makes req.query and req.params read-only, so the
 *    parsed values are stored in res.locals as validatedQuery and validatedParams.
 * On failure, responds with 400 and one detail per problem.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, res, next) => {
    const details: ErrorDetail[] = []

    const check = (label: 'body' | 'query' | 'params', schema: ZodType, value: unknown): unknown => {
      const result = schema.safeParse(value)
      if (result.success) return result.data
      for (const issue of result.error.issues) {
        details.push({ path: [label, ...issue.path.map(String)].join('.'), message: issue.message })
      }
      return undefined
    }

    if (schemas.body) {
      const parsed = check('body', schemas.body, req.body)
      if (details.length === 0) req.body = parsed
    }
    if (schemas.query) res.locals.validatedQuery = check('query', schemas.query, req.query)
    if (schemas.params) res.locals.validatedParams = check('params', schemas.params, req.params)

    if (details.length > 0) return next(new ValidationError(details))
    next()
  }
}
