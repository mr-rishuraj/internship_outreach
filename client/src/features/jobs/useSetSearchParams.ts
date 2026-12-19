import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/**
 * Replace the query string without adding a history entry for every keystroke.
 * Filter changes use replace, so the back button leaves the page instead of
 * stepping through each filter change.
 */
export function useSetSearchParams() {
  const [, setSearchParams] = useSearchParams()
  return useCallback(
    (params: URLSearchParams) => setSearchParams(params, { replace: true }),
    [setSearchParams],
  )
}
