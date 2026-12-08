export type MatchState = 'pre' | 'live' | 'final'

export type GameTeam = {
    id: number
    name: string
    short_name: string
    color: string | null
    conference: string | null
    rank: number | null
    seed: number | null
    wins: number
    losses: number
    sets_won: number | null
    is_winner: boolean |  null
}

export type SetScore = {
    home: number
    away: number
}

export type GameSummary = {
    id: number
    state: MatchState
    start_time: string
    home: GameTeam
    away: GameTeam
    sets: SetScore[]
    venue_city: string | null
    venue_state: string | null
    is_neutral_site: boolean | null
    bracket_round: string | null
}
