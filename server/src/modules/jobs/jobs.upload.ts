import multer from 'multer'
import type { RequestHandler } from 'express'
import { AppError, ValidationError } from '../../utils/errors.js'

const MAX_CSV_BYTES = 2 * 1024 * 1024
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_CSV_BYTES, files: 1 } })

/** Accepts one CSV file in the "file" field (max 2 MB). */
export function singleCsv(): RequestHandler {
  const parse = upload.single('file')
  return (req, res, next) => {
    parse(req, res, (error?: unknown) => {
      if (error) {
        if ((error as { code?: string }).code === 'LIMIT_FILE_SIZE') {
          return next(new AppError(413, 'PAYLOAD_TOO_LARGE', 'The CSV file is larger than 2 MB.'))
        }
        return next(new ValidationError([{ path: 'file', message: 'Upload one CSV file in the "file" field.' }]))
      }
      if (!req.file) return next(new ValidationError([{ path: 'file', message: 'Choose a CSV file to import.' }]))
      next()
    })
  }
}
