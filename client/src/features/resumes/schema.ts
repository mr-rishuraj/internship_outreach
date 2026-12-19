import { z } from 'zod'
import { parseList } from '../../utils/lists'

// Validation for one resume version. Projects use a field array in the form
// (add and remove rows), so each project is validated on its own.

const httpsUrl = z
  .string()
  .trim()
  .refine((value) => value === '' || /^https:\/\/\S+$/.test(value), 'Use a full link starting with https://')

export const resumeProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required.').max(80, 'Keep the name under 80 characters.'),
  description: z.string().trim().max(400, 'Keep the description under 400 characters.'),
  technologies: z
    .string()
    .transform(parseList)
    .pipe(z.array(z.string().max(40)).max(15, 'List up to 15 technologies.')),
  url: httpsUrl,
})

export const resumeSchema = z.object({
  label: z.string().trim().min(1, 'Give this version a name.').max(60, 'Keep the name under 60 characters.'),
  skills: z
    .string()
    .transform(parseList)
    .pipe(z.array(z.string().max(40)).max(40, 'Keep it to 40 skills or fewer.')),
  projects: z.array(resumeProjectSchema).max(10, 'Keep it to 10 projects or fewer.'),
})

export type ResumeFormInput = z.input<typeof resumeSchema>
export type ResumeFormValues = z.output<typeof resumeSchema>
