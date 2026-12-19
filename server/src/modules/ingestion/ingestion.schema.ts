import { z } from 'zod'

export const ADAPTER_IDS = ['yc-ats', 'hn-hiring'] as const

export const runIngestionSchema = z
  .object({
    adapters: z.array(z.enum(ADAPTER_IDS)).min(1).default(['yc-ats', 'hn-hiring']),
    dryRun: z.boolean().default(false),
    maxAgeYears: z.number().int().min(1).max(10).default(6),
    minTeamSize: z.number().int().min(1).max(500).default(5),
    maxTeamSize: z.number().int().min(5).max(1000).default(250),
    allowUnknownSize: z.boolean().default(true),
    internshipsOnly: z.boolean().default(false),
    earlyCareerOnly: z.boolean().default(false),
  })
  .refine((v) => v.maxTeamSize >= v.minTeamSize, {
    path: ['maxTeamSize'],
    message: 'Maximum team size must be >= minimum team size.',
  })

export const listRunsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(15),
})

export type RunIngestionInput = z.infer<typeof runIngestionSchema>
