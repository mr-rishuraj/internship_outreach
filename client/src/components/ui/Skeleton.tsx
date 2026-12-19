import type { HTMLAttributes } from 'react'
import { cn } from '../../utils/cn'

/** Placeholder block shown while data loads. Keeps layout stable. */
export function Skeleton({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-control bg-surface-raised', className)}
      {...rest}
    />
  )
}
