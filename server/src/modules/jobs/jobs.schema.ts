import { z } from 'zod'
import { ROLE_TYPES } from '../profile/profile.schema.js'

export const EMPLOYMENT_TYPES = ['INTERNSHIP', 'PART_TIME', 'FULL_TIME', 'CONTRACT'] as const
export const REMOTE_TYPES = ['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'] as const
export const JOB_STATUSES = ['ACTIVE', 'CLOSED', 'UNKNOWN'] as const

const optionalText = (max: number) => z.string().trim().max(max)
const optionalUrl = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === '' || /^https?:\/\/\S+$/.test(value), 'Use a full link starting with http:// or https://')
  .transform((value) => (value === '' ? null : value))
const money = z.number().int().min(0).max(10_000_000).nullable()
const years = z.number().int().min(0).max(40).nullable()

const jobFields = {
  companyId: z.uuid(),
  title: z.string().trim().min(1, 'Job title is required.').max(160),
  description: optionalText(4000).default(''),
  roleType: z.enum(ROLE_TYPES).default('other'),
  employmentType: z.enum(EMPLOYMENT_TYPES).default('INTERNSHIP'),
  remoteType: z.enum(REMOTE_TYPES).default('UNKNOWN'),
  location: optionalText(120).default(''),
  experienceMinYears: years.default(null),
  experienceMaxYears: years.default(null),
  stipendMin: money.default(null),
  stipendMax: money.default(null),
  currency: z.string().trim().length(3).toUpperCase().default('INR'),
  applyUrl: z
    .string()
    .trim()
    .max(300)
    .refine((value) => /^https?:\/\/\S+$/.test(value), 'Use the full application link, starting with http:// or https://'),
  sourceUrl: optionalUrl.default(null),
  skills: z.array(z.string().trim().min(1).max(40)).max(40).default([]),
  status: z.enum(JOB_STATUSES).default('ACTIVE'),
}

function checkRanges(value: { stipendMin?: number | null; stipendMax?: number | null; experienceMinYears?: number | null; experienceMaxYears?: number | null }, ctx: z.RefinementCtx) {
  if (value.stipendMin != null && value.stipendMax != null && value.stipendMax < value.stipendMin) {
    ctx.addIssue({ code: 'custom', path: ['stipendMax'], message: 'The maximum stipend is below the minimum.' })
  }
  if (value.experienceMinYears != null && value.experienceMaxYears != null && value.experienceMaxYears < value.experienceMinYears) {
    ctx.addIssue({ code: 'custom', path: ['experienceMaxYears'], message: 'The maximum experience is below the minimum.' })
  }
}

export const jobInputSchema = z.object(jobFields).superRefine(checkRanges)

export const jobPatchSchema = z
  .object({ ...jobFields, companyId: z.uuid().optional(), title: jobFields.title.optional(), applyUrl: jobFields.applyUrl.optional() })
  .partial()
  .extend({ markVerified: z.boolean().optional() })

export const jobIdParams = z.object({ id: z.uuid() })

/** Query string for the job list. Numbers arrive as text, so they are converted here. */
export const jobListQuery = z.object({
  q: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  remoteType: z.enum(REMOTE_TYPES).optional(),
  roleType: z.enum(ROLE_TYPES).optional(),
  stipendMin: z.coerce.number().int().min(0).max(10_000_000).optional(),
  skill: z.string().trim().max(40).optional(),
  status: z.enum(JOB_STATUSES).optional(),
  companyId: z.uuid().optional(),
  bookmarked: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(8),
})

export const matchQuery = z.object({ resumeId: z.uuid() })

export const recommendationQuery = z.object({
  resumeId: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})

export type JobInput = z.infer<typeof jobInputSchema>
export type JobPatch = z.infer<typeof jobPatchSchema>
export type JobListQuery = z.infer<typeof jobListQuery>
