import { useEffect, useRef, type ReactNode } from 'react'
import { cn } from '../../utils/cn'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  className?: string
}

/*
 * Built on the native <dialog> element. The browser provides focus trapping,
 * Escape-to-close and the inert background for free, so we only sync `open`
 * with showModal()/close().
 */
export function Dialog({ open, onClose, title, description, children, footer, className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        // Clicking the backdrop (the dialog element itself, not its content) closes it.
        if (event.target === event.currentTarget) onClose()
      }}
      aria-labelledby="dialog-title"
      aria-describedby={description ? 'dialog-description' : undefined}
      className={cn(
        'm-auto w-[min(92vw,32rem)] rounded-card border border-border bg-surface p-0 text-text shadow-xl',
        'backdrop:bg-black/40 backdrop:backdrop-blur-[2px]',
        className,
      )}
    >
      <div className="flex flex-col gap-1 px-5 pt-5">
        <h2 id="dialog-title" className="text-base font-semibold">
          {title}
        </h2>
        {description ? (
          <p id="dialog-description" className="text-sm text-text-muted">
            {description}
          </p>
        ) : null}
      </div>
      <div className="px-5 py-4">{children}</div>
      {footer ? (
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">{footer}</div>
      ) : null}
    </dialog>
  )
}
