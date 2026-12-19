import type { ReactNode } from 'react'
import { EmptyState } from '../ui'

export interface PagePlaceholderProps {
  title: string
  description: string
  /** Which session fills this page with real content, e.g. "Session 1.3". */
  comingIn?: string
  actions?: ReactNode
}

/**
 * Shared header and body for pages that are not built yet.
 * Replace the body with the real content in the session that owns the page.
 */
export function PagePlaceholder({ title, description, comingIn, actions }: PagePlaceholderProps) {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-text-muted">{description}</p>
        </div>
        {actions ? <div className="flex gap-2">{actions}</div> : null}
      </header>
      <EmptyState
        title={comingIn ? `Content arrives in ${comingIn}` : 'Nothing here yet'}
        description="This page is part of the layout. Its real content is built in a later session."
      />
    </div>
  )
}
