// Schedule page filters. They live in the URL (?conf=sec&ranked=true), so
// these helpers work on the parsed search params.
import type { GameSummary, GameTeam } from '../api/types'

// The API's conference slugs and the names the page shows for them.
export const CONFERENCE_NAMES = {
  'big-ten': 'Big Ten',
  acc: 'ACC',
  sec: 'SEC',
  'big-12': 'Big 12',
  'big-east': 'Big East',
} as const
export type Conference = keyof typeof CONFERENCE_NAMES
export const CONFERENCES = Object.keys(CONFERENCE_NAMES) as Conference[]

export function isConference(value: unknown): value is Conference {
  return CONFERENCES.some((c) => c === value)
}

export type ScheduleFilters = {
  conf?: Conference
  ranked?: boolean
}

export function filtersActive(filters: ScheduleFilters): boolean {
  return filters.conf !== undefined || filters.ranked === true
}

// In the tournament ranks are null and seeds take their place.
export function isRanked(team: GameTeam): boolean {
  return team.rank !== null || team.seed !== null
}

// Does this game pass the conference and ranked-vs-ranked filters?
// An unset filter lets every game through. A game matches a conference if either team is in it.
export function passesFilters(game: GameSummary, filters: ScheduleFilters): boolean {
  if (filters.conf !== undefined && game.home.conference !== filters.conf && game.away.conference !== filters.conf) {
    return false
  }
  if (filters.ranked === true && !(isRanked(game.home) && isRanked(game.away))) {
    return false
  }
  return true
}
