// PLACEHOLDER. Remembers bookmarks in localStorage so they survive reloads,
// the way the real database will. Removed in Stage 2.
const KEY = 'mock-bookmarks'

export function readBookmarkedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

export function writeBookmarked(jobId: string, bookmarked: boolean): void {
  const ids = readBookmarkedIds()
  if (bookmarked) ids.add(jobId)
  else ids.delete(jobId)
  localStorage.setItem(KEY, JSON.stringify([...ids]))
}
