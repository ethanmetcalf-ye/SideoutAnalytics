import { describe, expect, test } from 'vitest'
import type { GameSummary, GameTeam } from '../api/types'
import { filtersActive, isConference, passesFilters } from './filters'

function team(overrides: Partial<GameTeam> = {}): GameTeam {
  return {
    id: 1,
    name: 'Nebraska',
    short_name: 'NEB',
    color: null,
    conference: 'big-ten',
    rank: null,
    seed: null,
    wins: 0,
    losses: 0,
    sets_won: null,
    is_winner: null,
    ...overrides,
  }
}

function game(home: Partial<GameTeam>, away: Partial<GameTeam>): GameSummary {
  return {
    id: 1,
    state: 'pre',
    start_time: '2026-11-22T00:00:00Z',
    home: team(home),
    away: team(away),
    sets: [],
    venue_city: null,
    venue_state: null,
    is_neutral_site: null,
    bracket_round: null,
  }
}

test('isConference accepts slugs, not display names', () => {
  expect(isConference('big-ten')).toBe(true)
  expect(isConference('Big Ten')).toBe(false)
  expect(isConference(undefined)).toBe(false)
})

test('filtersActive', () => {
  expect(filtersActive({})).toBe(false)
  expect(filtersActive({ conf: 'sec' })).toBe(true)
  expect(filtersActive({ ranked: true })).toBe(true)
})

describe('passesFilters', () => {
  test('no filters lets every game through', () => {
    expect(passesFilters(game({}, {}), {})).toBe(true)
  })

  test('a conference matches either team', () => {
    expect(passesFilters(game({ conference: 'sec' }, {}), { conf: 'sec' })).toBe(true)
    expect(passesFilters(game({}, { conference: 'sec' }), { conf: 'sec' })).toBe(true)
    expect(passesFilters(game({}, { conference: null }), { conf: 'sec' })).toBe(false)
  })

  test('ranked needs both teams, and a tournament seed counts', () => {
    expect(passesFilters(game({ rank: 1 }, { rank: 2 }), { ranked: true })).toBe(true)
    expect(passesFilters(game({ rank: 1 }, {}), { ranked: true })).toBe(false)
    expect(passesFilters(game({ seed: 1 }, { seed: 4 }), { ranked: true })).toBe(true)
  })

  test('both filters have to pass', () => {
    const ranked = game({ rank: 1 }, { rank: 2 })
    expect(passesFilters(ranked, { ranked: true, conf: 'sec' })).toBe(false)
  })
})
