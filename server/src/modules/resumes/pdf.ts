import { extractText, getDocumentProxy } from 'unpdf'

/** Every PDF starts with these bytes. Checking them stops a renamed non-PDF file getting through. */
const PDF_MAGIC = Buffer.from('%PDF-')

export const MAX_PDF_BYTES = 5 * 1024 * 1024

export function looksLikePdf(data: Buffer): boolean {
  return data.length >= PDF_MAGIC.length && data.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)
}

/**
 * Reads the text layer of a PDF. Scanned pages (images only) return little or nothing;
 * the caller treats an empty result as "could not read", not as an error.
 */
export async function extractPdfText(data: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(data))
  const { text } = await extractText(pdf, { mergePages: true })
  return text.replace(/\s+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}
