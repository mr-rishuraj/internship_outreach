import { z } from 'zod'
import { ROLE_TYPE_OPTIONS } from '../jobs/filters'
import { parseList } from '../../utils/lists'

// Validation for the Profile form (PRD FR-A/profile). The form stores text, so the
// schema turns text into the values the API expects.
//   z.input  = what the form holds (strings)
//   z.output = what gets saved (numbers, arrays)

export const profileSchema = z.object({
  headline: z
    .string()
    .trim()
    .max(160, 'Keep the headline under 160 characters.'),
  location: z
    .string()
    .trim()
    .max(80, 'Keep the location under 80 characters.'),
  preferredRoleTypes: z
    .string()
    .transform(parseList)
    .pipe(
      z
        .array(z.enum(ROLE_TYPE_OPTIONS, { error: 'Unknown role type. Use the names from the Jobs filter.' }))
        .max(5, 'Choose up to 5 role types.'),
    ),
  remotePreference: z.enum(['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'], {
    error: 'Choose a work style.',
  }),
  minStipendMonthly: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d+$/.test(value), 'Enter whole rupees without commas, for example 20000.')
    .transform((value) => (value === '' ? null : Number(value)))
    .pipe(z.number().max(1_000_000, 'That is above the expected range.').nullable()),
})

export type ProfileFormInput = z.input<typeof profileSchema>
export type ProfileFormValues = z.output<typeof profileSchema>
