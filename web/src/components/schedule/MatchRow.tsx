import type { GameSummary, GameTeam } from '../../api/types'
import { TeamChip } from './TeamChip'

const startTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: 'numeric',
  minute: '2-digit',
})

function statusLabel(game: GameSummary): string {
  if (game.state === 'live') return '● Live'
  if (game.state === 'final') return 'Final'
  return `${startTimeFormat.format(new Date(game.start_time))} ET`
}

function standing(team: GameTeam): string | null {
  if (team.rank !== null) return `#${team.rank}`
  if (team.seed !== null) return `(${team.seed})`
  return null
}

export function MatchRow({ game }: { game: GameSummary }) {
  const started = game.state !== 'pre'
  const sides = [
    ['away', game.away],
    ['home', game.home],
  ] as const

  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 border-b border-line px-3 py-3.5 last:border-b-0 sm:grid-cols-[88px_minmax(0,1fr)_150px] sm:gap-5 sm:px-5">
      <div className="text-xs uppercase">
        <span className={game.state === 'live' ? 'text-live' : 'text-ink'}>{statusLabel(game)}</span>
        {game.bracket_round && <span className="mt-1 block text-muted">{game.bracket_round}</span>}
      </div>

      <table className="w-full min-w-0 table-fixed text-sm">
        <thead>
          <tr className="text-xs uppercase text-muted">
            <th className="pb-1 text-left font-normal">
              <span className="sr-only">Team</span>
            </th>
            {started ? (
              <>
                {game.sets.map((_, i) => (
                  <th key={i} className="hidden w-9 pb-1 text-center font-normal sm:table-cell">
                    S{i + 1}
                  </th>
                ))}
                <th className="w-12 pb-1 text-right font-normal">Sets</th>
              </>
            ) : (
              <th className="w-16 pb-1 text-right font-normal">W–L</th>
            )}
          </tr>
        </thead>
        <tbody>
          {sides.map(([side, team]) => {
            const other = side === 'home' ? 'away' : 'home'
            const lost = team.is_winner === false
            return (
              <tr key={side}>
                <td className="py-1">
                  <span className={`flex min-w-0 items-center gap-2.5 ${lost ? 'text-muted' : 'font-semibold text-ink'}`}>
                    <TeamChip team={team} />
                    <span className="truncate text-[15px]">
                      {standing(team) && (
                        <span className="mr-1.5 font-mono text-xs font-medium text-muted">{standing(team)}</span>
                      )}
                      {team.name}
                    </span>
                  </span>
                </td>
                {started ? (
                  <>
                    {game.sets.map((set, i) => {
                      const current = game.state === 'live' && i === game.sets.length - 1
                      const wonSet = set[side] > set[other]
                      return (
                        <td
                          key={i}
                          className={`hidden w-9 py-1 text-center font-mono text-xs sm:table-cell ${
                            current ? 'text-live' : wonSet ? 'font-semibold text-ink' : 'text-muted'
                          }`}
                        >
                          {set[side]}
                        </td>
                      )
                    })}
                    <td className={`w-12 py-1 text-right font-mono text-base ${lost ? 'text-muted' : 'font-semibold text-ink'}`}>
                      {team.sets_won}
                    </td>
                  </>
                ) : (
                  <td className="w-16 py-1 text-right font-mono text-xs text-muted">
                    {team.wins}–{team.losses}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="hidden text-right text-xs text-muted sm:block">
        {game.is_neutral_site && <span className="block font-medium text-ink">Neutral site</span>}
        {game.venue_city && game.venue_state && `${game.venue_city}, ${game.venue_state}`}
      </div>
    </div>
  )
}
