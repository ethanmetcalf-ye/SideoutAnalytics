import { Link } from '@tanstack/react-router'
import type { GameSummary } from '../../api/types'
import { addDays, easternDate, formatDay } from '../../lib/dates'

type DayStripProps = {
  week: string
  day: string
  games: GameSummary[]
}

function barClass(game: GameSummary, selected: boolean): string {
  if (game.state === 'live') return `h-4 ${selected ? 'bg-[#ff6b6b]' : 'bg-live'}`
  if (game.state === 'final') return 'h-3 bg-current'
  return 'h-3 border border-current'
}

// As many bars as fit a day on a phone. A busy Friday has over 200 matches.
const MAX_BARS = 5

export function DayStrip({ week, day, games }: DayStripProps) {
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(week, i))

  return (
    <>
      <div className="mb-3 grid grid-cols-7 overflow-hidden rounded-[3px] border border-line-strong bg-surface">
        {days.map((d) => {
          const dayGames = games.filter((game) => easternDate(game.start_time) === d)
          const selected = d === day
          const count = dayGames.length
          const anyLive = dayGames.some((game) => game.state === 'live')
          return (
            <Link
              key={d}
              to="/schedule"
              from="/schedule"
              search={(s) => ({ ...s, day: d })}
              aria-current={selected ? 'date' : undefined}
              aria-label={`${formatDay(d, { weekday: 'long', month: 'long', day: 'numeric' })}, ${count} ${count === 1 ? 'match' : 'matches'}`}
              className={`min-h-24 border-r border-line py-3 text-center last:border-r-0 ${
                selected ? 'bg-inverse text-[#ffffff]' : count ? 'text-ink hover:bg-sunk' : 'text-faint hover:bg-sunk'
              }`}
            >
              <span className={`block text-xs uppercase ${selected ? 'text-[#ffffff]/70' : 'text-muted'}`}>
                {formatDay(d, { weekday: 'short' })}
              </span>
              <span className="mt-0.5 block font-display text-3xl font-bold leading-none">
                {formatDay(d, { day: 'numeric' })}
              </span>
              <span aria-hidden="true" className="mt-2.5 flex h-4 items-end justify-center gap-[3px]">
                {count <= MAX_BARS ? (
                  dayGames.map((game) => (
                    <span key={game.id} className={`w-1.5 rounded-[1px] ${barClass(game, selected)}`} />
                  ))
                ) : (
                  <span
                    className={`font-mono text-xs leading-none ${anyLive ? (selected ? 'text-[#ff6b6b]' : 'text-live') : ''}`}
                  >
                    {count}
                  </span>
                )}
                {count === 0 && <span className="text-xs leading-none">–</span>}
              </span>
            </Link>
          )
        })}
      </div>
      <div aria-hidden="true" className="mb-6 flex flex-wrap gap-x-5 gap-y-1 text-xs uppercase text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-1.5 rounded-[1px] bg-ink" />
          Final
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-1.5 rounded-[1px] bg-live" />
          Live
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-1.5 rounded-[1px] border border-ink" />
          Upcoming
        </span>
      </div>
    </>
  )
}
