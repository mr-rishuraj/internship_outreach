import { z } from 'zod'

const https = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === '' || /^https:\/\/\S+$/.test(value), 'Use a full link starting with https://')

export const resumeIdParams = z.object({ id: z.uuid() })

export const projectInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400),
  technologies: z.array(z.string().trim().min(1).max(40)).max(15),
  url: https,
})

/** PATCH body: every field optional. Lists replace the whole list (see docs/API.md §6). */
export const updateResumeSchema = z.object({
  label: z.string().trim().min(1).max(60).optional(),
  skills: z.array(z.string().trim().min(1).max(40)).max(40).optional(),
  projects: z.array(projectInputSchema).max(10).optional(),
})

export type UpdateResumeInput = z.infer<typeof updateResumeSchema>
export type ProjectInput = z.infer<typeof projectInputSchema>
