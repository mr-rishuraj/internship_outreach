import multer from 'multer'
import type { RequestHandler } from 'express'
import { AppError, ValidationError } from '../../utils/errors.js'
import { MAX_PDF_BYTES, looksLikePdf } from './pdf.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1, fields: 10 },
})

/**
 * Accepts one PDF in the "file" field. Turns multer's errors into our envelope, and
 * checks the file's own bytes (not the name or the declared type) before the handler runs.
 */
export function singlePdf(): RequestHandler {
  const parse = upload.single('file')
  return (req, res, next) => {
    parse(req, res, (error?: unknown) => {
      if (error) {
        const code = (error as { code?: string }).code
        if (code === 'LIMIT_FILE_SIZE') {
          return next(new AppError(413, 'PAYLOAD_TOO_LARGE', 'The file is larger than 5 MB.'))
        }
        return next(new ValidationError([{ path: 'file', message: 'Upload one PDF file in the "file" field.' }]))
      }
      if (!req.file) {
        return next(new ValidationError([{ path: 'file', message: 'Choose a PDF file to upload.' }]))
      }
      if (!looksLikePdf(req.file.buffer)) {
        return next(new ValidationError([{ path: 'file', message: 'The file is not a PDF.' }]))
      }
      next()
    })
  }
}
