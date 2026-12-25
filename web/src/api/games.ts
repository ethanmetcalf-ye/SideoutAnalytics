import { queryOptions } from '@tanstack/react-query'
import type { GameSummary, LatestDay } from './types'

// from and to are Eastern calendar days ('YYYY-MM-DD'); to is exclusive.
export async function fetchGames(from: string, to: string, signal?: AbortSignal): Promise<GameSummary[]> {
  const response = await fetch(`/api/games?${new URLSearchParams({ from, to })}`, { signal })
  if (!response.ok) throw new Error(`GET /games failed with ${response.status}`)
  return response.json()
}

export function gamesQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ['games', from, to],
    queryFn: ({ signal }) => fetchGames(from, to, signal),
  })
}

// The last Eastern day before `before` that has a match.
export function latestDayQuery(before: string) {
  return queryOptions({
    queryKey: ['latest-day', before],
    queryFn: async ({ signal }): Promise<LatestDay> => {
      const response = await fetch(`/api/games/latest-day?${new URLSearchParams({ before })}`, { signal })
      if (!response.ok) throw new Error(`GET /games/latest-day failed with ${response.status}`)
      return response.json()
    },
    // the page can open on this week without it, so don't keep people waiting
    retry: 1,
  })
}
