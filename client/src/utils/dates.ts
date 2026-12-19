// Calendar dates (YYYY-MM-DD) and timestamps. Calendar dates are used for
// follow-ups so that "due today" means the same day for everyone, regardless of time.

/** Today as YYYY-MM-DD, in UTC. */
export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** The calendar date part of an ISO timestamp, as YYYY-MM-DD. */
export function dayOf(isoTimestamp: string): string {
  return isoTimestamp.slice(0, 10)
}

export function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** The Monday of the week containing this date (ISO week, starting Monday). */
export function weekStartIso(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  const dayOfWeek = date.getUTCDay() || 7
  return addDays(isoDate, 1 - dayOfWeek)
}

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const DATE_TIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

/** "19 Dec" for a YYYY-MM-DD value (parsed as local midnight, so no off-by-one). */
export function formatCalendarDate(isoDate: string): string {
  return SHORT_DATE.format(new Date(`${isoDate}T00:00:00`))
}

/** "19 Dec, 10:30" for a timestamp, in the user's local time zone. */
export function formatTimestamp(isoTimestamp: string): string {
  return DATE_TIME.format(new Date(isoTimestamp))
}
