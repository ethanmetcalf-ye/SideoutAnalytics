// Hand-written games for building the Schedule page before GET /games exists.
// They double as test fixtures later: the endpoint (W6-04) should return
// games shaped exactly like these.
import type { GameSummary, GameTeam } from './types'

type TeamBase = Pick<GameTeam, 'id' | 'name' | 'short_name' | 'color' | 'conference' | 'wins' | 'losses'>

const NEB: TeamBase = { id: 1, name: 'Nebraska', short_name: 'NEB', color: '#E41C38', conference: 'Big Ten', wins: 27, losses: 2 }
const WIS: TeamBase = { id: 2, name: 'Wisconsin', short_name: 'WIS', color: '#C5050C', conference: 'Big Ten', wins: 22, losses: 6 }
const PSU: TeamBase = { id: 3, name: 'Penn State', short_name: 'PSU', color: '#041E42', conference: 'Big Ten', wins: 24, losses: 5 }
const STAN: TeamBase = { id: 4, name: 'Stanford', short_name: 'STAN', color: '#8C1515', conference: 'ACC', wins: 23, losses: 5 }
const LOU: TeamBase = { id: 5, name: 'Louisville', short_name: 'LOU', color: '#AD0000', conference: 'ACC', wins: 21, losses: 7 }
const PITT: TeamBase = { id: 6, name: 'Pittsburgh', short_name: 'PITT', color: '#003594', conference: 'ACC', wins: 26, losses: 3 }
const UK: TeamBase = { id: 7, name: 'Kentucky', short_name: 'UK', color: '#0033A0', conference: 'SEC', wins: 20, losses: 8 }
const TEX: TeamBase = { id: 8, name: 'Texas', short_name: 'TEX', color: '#BF5700', conference: 'SEC', wins: 23, losses: 4 }
const UF: TeamBase = { id: 9, name: 'Florida', short_name: 'UF', color: '#0021A5', conference: 'SEC', wins: 19, losses: 9 }
const KU: TeamBase = { id: 10, name: 'Kansas', short_name: 'KU', color: '#0051BA', conference: 'Big 12', wins: 15, losses: 13 }
const ASU: TeamBase = { id: 11, name: 'Arizona State', short_name: 'ASU', color: '#8C1D40', conference: 'Big 12', wins: 14, losses: 14 }
const BYU: TeamBase = { id: 12, name: 'BYU', short_name: 'BYU', color: '#002E5D', conference: 'Big 12', wins: 21, losses: 8 }
const CREI: TeamBase = { id: 13, name: 'Creighton', short_name: 'CREI', color: '#005CA9', conference: 'Big East', wins: 25, losses: 4 }
// No color on file: the chip should fall back to neutral.
const MARQ: TeamBase = { id: 14, name: 'Marquette', short_name: 'MARQ', color: null, conference: 'Big East', wins: 17, losses: 11 }
// Non-NCAA exhibition opponent: no conference.
const PARK: TeamBase = { id: 15, name: 'Park University', short_name: 'PARK', color: '#00244C', conference: null, wins: 9, losses: 18 }

// Builds one side of a game. Pre games have no sets_won or winner yet;
// live games have sets_won but no winner.
function team(
    base: TeamBase,
    rank: number | null,
    sets_won: number | null = null,
    is_winner: boolean | null = null,
    seed: number | null = null,
): GameTeam {
    return { ...base, rank, seed, sets_won, is_winner }
}

export const sampleGames: GameSummary[] = [
    // Sun Nov 22: five-set final, ranked vs ranked.
    {
        id: 1,
        state: 'final',
        start_time: '2026-11-22T19:00:00Z',
        home: team(NEB, 1, 3, true),
        away: team(WIS, 6, 2, false),
        sets: [
            { home: 25, away: 22 },
            { home: 23, away: 25 },
            { home: 25, away: 20 },
            { home: 22, away: 25 },
            { home: 15, away: 12 },
        ],
        venue_city: 'Lincoln',
        venue_state: 'NE',
        is_neutral_site: false,
        bracket_round: null,
    },
    // Sun Nov 22: 3-0 sweep, ranked vs ranked.
    {
        id: 2,
        state: 'final',
        start_time: '2026-11-22T21:00:00Z',
        home: team(TEX, 4, 3, true),
        away: team(UF, 18, 0, false),
        sets: [
            { home: 25, away: 18 },
            { home: 25, away: 20 },
            { home: 25, away: 16 },
        ],
        venue_city: 'Austin',
        venue_state: 'TX',
        is_neutral_site: false,
        bracket_round: null,
    },
    // Mon Nov 23: no games.
    // Tue Nov 24: four-set final, away team wins.
    {
        id: 3,
        state: 'final',
        start_time: '2026-11-25T00:00:00Z',
        home: team(LOU, 9, 1, false),
        away: team(PITT, 2, 3, true),
        sets: [
            { home: 25, away: 23 },
            { home: 19, away: 25 },
            { home: 21, away: 25 },
            { home: 22, away: 25 },
        ],
        venue_city: 'Louisville',
        venue_state: 'KY',
        is_neutral_site: false,
        bracket_round: null,
    },
    // Wed Nov 25: both teams unranked, venue unknown.
    {
        id: 4,
        state: 'final',
        start_time: '2026-11-26T01:00:00Z',
        home: team(KU, null, 3, true),
        away: team(ASU, null, 1, false),
        sets: [
            { home: 25, away: 21 },
            { home: 26, away: 28 },
            { home: 25, away: 19 },
            { home: 25, away: 22 },
        ],
        venue_city: null,
        venue_state: null,
        is_neutral_site: false,
        bracket_round: null,
    },
    // Wed Nov 25: Big East; home team has no color.
    {
        id: 5,
        state: 'final',
        start_time: '2026-11-26T00:00:00Z',
        home: team(MARQ, null, 1, false),
        away: team(CREI, 12, 3, true),
        sets: [
            { home: 20, away: 25 },
            { home: 25, away: 23 },
            { home: 18, away: 25 },
            { home: 21, away: 25 },
        ],
        venue_city: 'Milwaukee',
        venue_state: 'WI',
        is_neutral_site: false,
        bracket_round: null,
    },
    // Thu Nov 26: exhibition against a non-NCAA opponent.
    {
        id: 6,
        state: 'final',
        start_time: '2026-11-26T18:00:00Z',
        home: team(PSU, 7, 3, true),
        away: team(PARK, null, 0, false),
        sets: [
            { home: 25, away: 12 },
            { home: 25, away: 15 },
            { home: 25, away: 10 },
        ],
        venue_city: 'University Park',
        venue_state: 'PA',
        is_neutral_site: false,
        bracket_round: null,
    },
    // Fri Nov 27: live, third set in progress (the last entry in sets).
    {
        id: 7,
        state: 'live',
        start_time: '2026-11-28T00:00:00Z',
        home: team(UK, 10, 1),
        away: team(STAN, 8, 1),
        sets: [
            { home: 25, away: 20 },
            { home: 21, away: 25 },
            { home: 9, away: 7 },
        ],
        venue_city: 'Lexington',
        venue_state: 'KY',
        is_neutral_site: false,
        bracket_round: null,
    },
    // Sat Nov 28: NCAA tournament, seeds instead of ranks, neutral site.
    {
        id: 8,
        state: 'pre',
        start_time: '2026-11-28T18:00:00Z',
        home: team(CREI, null, null, null, 4),
        away: team(BYU, null, null, null, 13),
        sets: [],
        venue_city: 'Omaha',
        venue_state: 'NE',
        is_neutral_site: true,
        bracket_round: 'First Round',
    },
    // Sat Nov 28: upcoming, ranked vs unranked.
    {
        id: 9,
        state: 'pre',
        start_time: '2026-11-28T20:00:00Z',
        home: team(PITT, 2),
        away: team(MARQ, null),
        sets: [],
        venue_city: 'Pittsburgh',
        venue_state: 'PA',
        is_neutral_site: false,
        bracket_round: null,
    },
    // Sat Nov 28: upcoming Big Ten game.
    {
        id: 10,
        state: 'pre',
        start_time: '2026-11-29T01:00:00Z',
        home: team(WIS, 6),
        away: team(PSU, 7),
        sets: [],
        venue_city: 'Madison',
        venue_state: 'WI',
        is_neutral_site: false,
        bracket_round: null,
    },
]
