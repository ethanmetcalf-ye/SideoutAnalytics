// Date helpers for the Schedule page. Days are 'YYYY-MM-DD' strings in
// US Eastern time

const easternFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// The Eastern calendar day an instant falls on.
export function easternDate(instant: string | Date): string {
  return easternFormat.format(new Date(instant))
}

// Calendar arithmetic on 'YYYY-MM-DD' strings. Done in UTC so DST can't shift a day.
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// The Sunday that starts the week containing this day.
export function weekStartOf(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay() // 0 = Sunday
  return addDays(day, -weekday)
}

// Formats a 'YYYY-MM-DD' day for display, e.g. { weekday: 'short' } -> 'Sun'.
// The day is read at UTC midnight and formatted in UTC, so it can't shift.
export function formatDay(day: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  )
}
