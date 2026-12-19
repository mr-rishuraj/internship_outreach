/**
 * Join class names, skipping falsy values.
 *
 * Tiny on purpose: no dependency needed for this. Example:
 *   cn('px-3', isActive && 'bg-accent', undefined) -> 'px-3 bg-accent'
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}
