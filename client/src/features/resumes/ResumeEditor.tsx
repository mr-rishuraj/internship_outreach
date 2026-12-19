import { useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Card, CardBody, CardHeader, CardTitle, Field, Input, Textarea } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import type { Resume } from '../../types/domain'
import { formatList } from '../../utils/lists'
import { useSaveResume } from './api'
import { resumeSchema, type ResumeFormInput, type ResumeFormValues } from './schema'

export interface ResumeEditorProps {
  resume: Resume
}

const emptyProject = { name: '', description: '', technologies: '', url: '' }

/**
 * Edit the structured parts of one resume version. Projects are a field array:
 * add and remove rows, each validated by the Zod schema.
 */
export function ResumeEditor({ resume }: ResumeEditorProps) {
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const save = useSaveResume()

  const form = useForm<ResumeFormInput, unknown, ResumeFormValues>({
    resolver: zodResolver(resumeSchema),
    defaultValues: {
      label: resume.label,
      skills: formatList(resume.skills),
      projects: resume.projects.map((project) => ({
        name: project.name,
        description: project.description,
        technologies: formatList(project.technologies),
        url: project.url,
      })),
    },
  })

  const { register, control, handleSubmit, formState } = form
  const projects = useFieldArray({ control, name: 'projects' })

  function onSubmit(values: ResumeFormValues) {
    save.mutate(
      { ...resume, label: values.label, skills: values.skills, projects: values.projects },
      { onSuccess: () => setSavedAt(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })) },
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6" aria-label={`Edit ${resume.label}`}>
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-5">
          <Field id="resume-label" label="Version name" error={formState.errors.label?.message}>
            <Input id="resume-label" aria-invalid={!!formState.errors.label} {...register('label')} />
          </Field>
          <Field id="resume-skills" label="Skills" hint="Separate with commas." error={formState.errors.skills?.message}>
            <Textarea id="resume-skills" className="min-h-20" aria-invalid={!!formState.errors.skills} {...register('skills')} />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Projects</CardTitle>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={projects.fields.length >= 10}
            onClick={() => projects.append(emptyProject)}
          >
            <Icon name="plus" size={14} /> Add project
          </Button>
        </CardHeader>
        <CardBody className="flex flex-col gap-6">
          {projects.fields.length === 0 ? (
            <p className="text-sm text-text-muted">No projects yet. Add one to use it in outreach messages.</p>
          ) : null}

          {projects.fields.map((field, index) => {
            const errors = formState.errors.projects?.[index]
            return (
              <fieldset key={field.id} className="flex flex-col gap-4 rounded-control border border-border p-4">
                <legend className="px-1 text-sm font-medium text-text-muted">Project {index + 1}</legend>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field id={`project-${index}-name`} label="Name" error={errors?.name?.message}>
                    <Input id={`project-${index}-name`} aria-invalid={!!errors?.name} {...register(`projects.${index}.name`)} />
                  </Field>
                  <Field id={`project-${index}-url`} label="Link (optional)" error={errors?.url?.message}>
                    <Input id={`project-${index}-url`} placeholder="https://" aria-invalid={!!errors?.url} {...register(`projects.${index}.url`)} />
                  </Field>
                </div>
                <Field id={`project-${index}-tech`} label="Technologies" hint="Separate with commas." error={errors?.technologies?.message}>
                  <Input id={`project-${index}-tech`} {...register(`projects.${index}.technologies`)} />
                </Field>
                <Field id={`project-${index}-desc`} label="Description" error={errors?.description?.message}>
                  <Textarea id={`project-${index}-desc`} {...register(`projects.${index}.description`)} />
                </Field>
                <div className="flex justify-end">
                  <Button type="button" variant="ghost" size="sm" onClick={() => projects.remove(index)}>
                    Remove project
                  </Button>
                </div>
              </fieldset>
            )
          })}
        </CardBody>
      </Card>

      <footer className="flex items-center justify-end gap-3">
        {savedAt && !formState.isDirty ? <span className="text-sm text-text-muted" role="status">Saved at {savedAt}</span> : null}
        <Button type="submit" variant="primary" disabled={!formState.isDirty || formState.isSubmitting}>
          {formState.isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
      </footer>
    </form>
  )
}
