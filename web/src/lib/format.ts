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

const ROUND_NAMES: Record<string, string> = {
  '1': 'First round',
  '2': 'Second round',
  '3': 'Regional semifinal',
  '4': 'Regional final',
  '5': 'Semifinal',
  '6': 'Final',
}

// The API's NCAA tournament round ('1' to '6') as a name, null outside the tournament.
export function roundLabel(game: GameSummary): string | null {
  if (game.bracket_round === null) return null
  return ROUND_NAMES[game.bracket_round] ?? `Round ${game.bracket_round}`
}
