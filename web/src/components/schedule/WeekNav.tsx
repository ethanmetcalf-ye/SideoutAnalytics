import { Link } from '@tanstack/react-router'
import { addDays, formatDay } from '../../lib/dates'

function weekRange(week: string): string {
  const end = addDays(week, 6)
  const startLabel = formatDay(week, { month: 'short', day: 'numeric' })
  const sameMonth = week.slice(0, 7) === end.slice(0, 7)
  const endLabel = formatDay(end, sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' })
  return `${startLabel} – ${endLabel}`
}

type WeekNavProps = {
  week: string
  thisWeek: string
  hasTournament: boolean
}

export function WeekNav({ week, thisWeek, hasTournament }: WeekNavProps) {
  const prev = addDays(week, -7)
  const next = addDays(week, 7)
  const relative =
    week === thisWeek ? 'This week' : prev === thisWeek ? 'Next week' : next === thisWeek ? 'Last week' : null
  const note = [relative, hasTournament ? 'NCAA Tournament' : null].filter(Boolean).join(' · ')
  const side =
    'inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-[2px] px-2 text-sm font-medium text-muted hover:bg-sunk hover:text-ink'

  return (
    <nav
      aria-label="Week"
      className="mb-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3"
    >
      <Link
        to="/schedule"
        from="/schedule"
        search={(s) => ({ ...s, week: prev, day: undefined })}
        className={`${side} -ml-2 justify-self-start`}
      >
        <span aria-hidden="true">‹</span>
        <span className="sr-only">Previous week, </span>
        {weekRange(prev)}
      </Link>
      <div className="text-center" aria-live="polite">
        <p className="whitespace-nowrap font-display text-2xl font-bold uppercase leading-none tracking-tight text-ink sm:text-3xl">
          {weekRange(week)}
        </p>
        <p className="mt-1.5 min-h-4 whitespace-nowrap text-xs uppercase text-muted">{note}</p>
      </div>
      <Link
        to="/schedule"
        from="/schedule"
        search={(s) => ({ ...s, week: next, day: undefined })}
        className={`${side} -mr-2 justify-self-end`}
      >
        <span className="sr-only">Next week, </span>
        {weekRange(next)}
        <span aria-hidden="true">›</span>
      </Link>
    </nav>
  )
}
