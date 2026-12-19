/** Turn "Go, PostgreSQL,  Docker" into ["Go", "PostgreSQL", "Docker"]. Empty items are dropped. */
export function parseList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function formatList(items: string[]): string {
  return items.join(', ')
}
