import { Link } from '@tanstack/react-router'
import type { GameSummary } from '../../api/types'
import { easternDate, formatDay } from '../../lib/dates'
import { isRanked } from '../../lib/filters'
import { standing, startTimeLabel } from '../../lib/format'

function result(game: GameSummary): string {
  if (game.state === 'final') return `${game.away.sets_won}–${game.home.sets_won}`
  if (game.state === 'live') return '● Live'
  return startTimeLabel(game).replace(' ET', '')
}

export function RankedShowdowns({ games }: { games: GameSummary[] }) {
  const showdowns = games
    .filter((game) => isRanked(game.home) && isRanked(game.away))
    .sort((a, b) => a.start_time.localeCompare(b.start_time))

  return (
    <section>
      <h2 className="mb-3 font-display text-2xl font-bold uppercase">Ranked showdowns</h2>
      {showdowns.length === 0 ? (
        <p className="border-t border-line pt-3 text-sm text-muted">No ranked matchups this week.</p>
      ) : (
        <ol className="border-t border-line">
          {showdowns.map((game) => {
            const day = easternDate(game.start_time)
            return (
              <li key={game.id}>
                <Link
                  from="/schedule"
                  search={(s) => ({ ...s, day })}
                  className="grid min-h-11 w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 border-b border-line py-2.5 text-sm hover:bg-sunk"
                >
                  <span className="text-xs uppercase text-muted">{formatDay(day, { weekday: 'short' })}</span>
                  <span className="truncate font-semibold text-ink">
                    <span className="font-mono text-xs font-medium text-muted">{standing(game.away)}</span>{' '}
                    {game.away.short_name} <span className="text-xs font-normal uppercase text-muted">at</span>{' '}
                    <span className="font-mono text-xs font-medium text-muted">{standing(game.home)}</span>{' '}
                    {game.home.short_name}
                  </span>
                  <span
                    className={`whitespace-nowrap font-mono text-xs ${game.state === 'live' ? 'text-live' : 'text-ink'}`}
                  >
                    {result(game)}
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
