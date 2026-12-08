// Display helpers shared by the schedule components.
import type { GameSummary, GameTeam } from '../api/types'

const startTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hour: 'numeric',
  minute: '2-digit',
})

// '7:00 PM ET'
export function startTimeLabel(game: GameSummary): string {
  return `${startTimeFormat.format(new Date(game.start_time))} ET`
}

// '#2' during the season, '(4)' in the tournament, null if neither.
export function standing(team: GameTeam): string | null {
  if (team.rank !== null) return `#${team.rank}`
  if (team.seed !== null) return `(${team.seed})`
  return null
}
