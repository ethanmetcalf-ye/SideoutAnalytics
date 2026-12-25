import { Link } from '@tanstack/react-router'
import type { GameSummary } from '../../api/types'
import { CONFERENCE_NAMES, CONFERENCES, passesFilters, type Conference } from '../../lib/filters'

type WeekByConferenceProps = {
  games: GameSummary[]
  active: Conference | undefined
}

export function WeekByConference({ games, active }: WeekByConferenceProps) {
  const counts = CONFERENCES.map((conf) => ({
    conf,
    count: games.filter((game) => passesFilters(game, { conf })).length,
  }))
  const max = Math.max(1, ...counts.map((c) => c.count))

  return (
    <section>
      <h2 className="mb-3 font-display text-2xl font-bold uppercase">Week by conference</h2>
      <div className="space-y-1">
        {counts.map(({ conf, count }) => {
          const selected = active === conf
          return (
            <Link
              key={conf}
              from="/schedule"
              search={(s) => ({ ...s, conf: selected ? undefined : conf })}
              aria-current={selected ? 'true' : undefined}
              aria-label={`${CONFERENCE_NAMES[conf]}: ${count} ${count === 1 ? 'match' : 'matches'}`}
              className={`grid min-h-10 w-full grid-cols-[76px_1fr_24px] items-center gap-3 rounded-[2px] px-1 text-sm hover:bg-sunk ${
                selected ? 'bg-sunk' : ''
              }`}
            >
              <span className="font-medium text-ink">{CONFERENCE_NAMES[conf]}</span>
              <span className="h-3 rounded-[1px] bg-line">
                <span className="block h-full rounded-[1px] bg-ink" style={{ width: `${(count / max) * 100}%` }} />
              </span>
              <span className="text-right font-mono text-xs text-ink">{count}</span>
            </Link>
          )
        })}
      </div>
      <p className="mt-2 text-xs text-muted">Matches with a team from each conference. Click a bar to filter.</p>
    </section>
  )
}
