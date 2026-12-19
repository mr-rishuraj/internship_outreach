import { z } from 'zod'

export const COMPANY_STAGES = ['IDEA', 'PRE_SEED', 'SEED', 'SERIES_A_PLUS', 'GROWTH', 'PUBLIC', 'OTHER'] as const

/** Optional web link. Empty text means "not set". Only http and https are allowed. */
const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === '' || /^https?:\/\/\S+$/.test(value), 'Use a full link starting with http:// or https://')
  .transform((value) => (value === '' ? null : value))

const optionalEmail = z
  .string()
  .trim()
  .max(200)
  .refine((value) => value === '' || z.email().safeParse(value).success, 'Enter a valid email address.')
  .transform((value) => (value === '' ? null : value.toLowerCase()))

export const idParams = z.object({ id: z.uuid() })

export const companyInputSchema = z.object({
  name: z.string().trim().min(1, 'Company name is required.').max(120),
  website: optionalUrl.default(null),
  industry: z.string().trim().max(80).default(''),
  description: z.string().trim().max(2000).default(''),
  stage: z.enum(COMPANY_STAGES).default('OTHER'),
  location: z.string().trim().max(120).default(''),
  careersUrl: optionalUrl.default(null),
  linkedinUrl: optionalUrl.default(null),
})

/** PATCH: every field optional. */
export const companyPatchSchema = companyInputSchema.partial()

export const companyListQuery = z.object({
  q: z.string().trim().max(120).optional(),
  stage: z.enum(COMPANY_STAGES).optional(),
  industry: z.string().trim().max(80).optional(),
})

export const contactInputSchema = z.object({
  fullName: z.string().trim().min(1, 'Name is required.').max(120),
  title: z.string().trim().max(120).default(''),
  linkedinUrl: optionalUrl.default(null),
  email: optionalEmail.default(null),
  isPrimary: z.boolean().default(false),
  notes: z.string().trim().max(1000).default(''),
})

export const contactPatchSchema = contactInputSchema.partial()

export const noteInputSchema = z.object({
  body: z.string().trim().min(1, 'Write something first.').max(2000),
  contactId: z.uuid().nullable().optional().transform((value) => value ?? null),
})

export type CompanyInput = z.infer<typeof companyInputSchema>
export type CompanyPatch = z.infer<typeof companyPatchSchema>
export type ContactInput = z.infer<typeof contactInputSchema>
export type ContactPatch = z.infer<typeof contactPatchSchema>
export type NoteInput = z.infer<typeof noteInputSchema>
