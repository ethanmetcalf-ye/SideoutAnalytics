import { queryOptions } from '@tanstack/react-query'
import type { GameSummary } from './types'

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
