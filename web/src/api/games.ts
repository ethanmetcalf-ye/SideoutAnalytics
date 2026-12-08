import { queryOptions } from '@tanstack/react-query'
import { sampleGames } from './sampleGames'
import { easternDate } from '../lib/dates'
import type { GameSummary } from './types'


// Stands in for GET /games?from=...&to=... until W6-04 exists.
// from and to are Eastern calendar days ('YYYY-MM-DD'); to is exclusive.
export async function fetchGames(from: string, to: string): Promise<GameSummary[]> {
  await new Promise((resolve) => setTimeout(resolve, 400))
  return sampleGames.filter((game) => {
    const day = easternDate(game.start_time)
    return day >= from && day < to
  })
}

export function gamesQuery(from: string, to: string) {
  return queryOptions({
    queryKey: ['games', from, to],
    queryFn: () => fetchGames(from, to),
  })
}
