import { z } from 'zod'

/** Same values as the Jobs filter on the frontend (client/src/features/jobs/filters.ts). */
export const ROLE_TYPES = [
  'backend', 'frontend', 'fullstack', 'data', 'ml', 'devops', 'security', 'mobile', 'embedded', 'testing', 'other',
] as const
export const REMOTE_PREFERENCES = ['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'] as const

export const profileInputSchema = z.object({
  headline: z.string().trim().max(160),
  location: z.string().trim().max(80),
  preferredRoleTypes: z.array(z.enum(ROLE_TYPES)).max(5),
  remotePreference: z.enum(REMOTE_PREFERENCES),
  /** Whole rupees per month, or null when not set. */
  minStipendMonthly: z.number().int().min(0).max(1_000_000).nullable(),
})

export type ProfileInput = z.infer<typeof profileInputSchema>
