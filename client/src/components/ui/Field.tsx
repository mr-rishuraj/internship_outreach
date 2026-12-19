import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { cn } from '../../utils/cn'

/*
 * Shared look for text-like controls. Kept in one place so inputs, textareas
 * and selects always match.
 */
const controlBase = cn(
  'w-full rounded-control border border-border bg-surface px-3 text-sm text-text',
  'placeholder:text-text-subtle',
  'transition-colors duration-150',
  'focus:border-border-strong focus:outline-none',
  'aria-[invalid=true]:border-danger',
  'disabled:opacity-50',
)

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlBase, 'h-9', className)} {...rest} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(controlBase, 'min-h-24 py-2 leading-relaxed', className)} {...rest} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(controlBase, 'h-9 pr-8', className)} {...rest}>
      {children}
    </select>
  )
}

export interface FieldProps {
  id: string
  label: string
  hint?: string
  error?: string
  children: ReactNode
}

/**
 * Wraps a control with a label, optional hint and error message.
 * The control receives `id`, `aria-describedby` and `aria-invalid` from the caller.
 */
export function Field({ id, label, hint, error, children }: FieldProps) {
  const messageId = `${id}-message`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
      </label>
      {children}
      {error ? (
        <p id={messageId} className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="text-xs text-text-subtle">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
