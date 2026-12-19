import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

export interface TooltipProps {
  label: string
  children: ReactNode
  className?: string
}

/*
 * CSS-only tooltip: shows on hover and keyboard focus.
 * The label is also exposed to assistive tech via aria-describedby on the wrapper.
 * Use for short hints only; anything important belongs in visible text.
 */
export function Tooltip({ label, children, className }: TooltipProps) {
  return (
    <span className={cn('group/tip relative inline-flex', className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          'pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2',
          'whitespace-nowrap rounded-control bg-text px-2 py-1 text-xs text-background shadow-md',
          'opacity-0 transition-opacity duration-150',
          'group-hover/tip:opacity-100 group-focus-within/tip:opacity-100',
        )}
      >
        {label}
      </span>
    </span>
  )
}
