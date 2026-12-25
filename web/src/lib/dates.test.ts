import { describe, expect, test } from 'vitest'
import { addDays, easternDate, formatDay, isDay, openingDay, weekStartOf } from './dates'

describe('isDay', () => {
  test.each(['2026-11-22', '2028-02-29'])('accepts %s', (value) => {
    expect(isDay(value)).toBe(true)
  })

  test.each(['2026-13-01', '2026-02-31', '2026-02-29', '2026-1-1', '2026-11-22T00:00', '', 20261122, undefined, null])(
    'rejects %s',
    (value) => {
      expect(isDay(value)).toBe(false)
    },
  )
})

describe('easternDate', () => {
  test('an evening match is still that day in the East', () => {
    expect(easternDate('2025-12-06T01:00:00Z')).toBe('2025-12-05')
  })

  test('midnight moves with daylight saving time', () => {
    expect(easternDate('2026-08-29T04:00:00Z')).toBe('2026-08-29')
    expect(easternDate('2026-11-29T04:00:00Z')).toBe('2026-11-28')
  })
})

test('addDays crosses months, years and clock changes', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  expect(addDays('2026-10-31', 2)).toBe('2026-11-02')
})

test('weekStartOf is the Sunday on or before', () => {
  expect(weekStartOf('2026-11-22')).toBe('2026-11-22')
  expect(weekStartOf('2026-11-28')).toBe('2026-11-22')
  expect(weekStartOf('2027-01-01')).toBe('2026-12-27')
})

describe('openingDay', () => {
  test('stays on today when there is a match today or later this week', () => {
    expect(openingDay('2026-11-24', '2026-11-24')).toBe('2026-11-24')
    expect(openingDay('2026-11-24', '2026-11-27')).toBe('2026-11-24')
  })

  test('goes back to the last match day when none are left this week', () => {
    expect(openingDay('2026-12-24', '2026-12-20')).toBe('2026-12-20')
    expect(openingDay('2026-12-29', '2026-12-20')).toBe('2026-12-20')
  })

  test('stays on today when there is no answer', () => {
    expect(openingDay('2026-12-29', null)).toBe('2026-12-29')
    expect(openingDay('2026-12-29', undefined)).toBe('2026-12-29')
  })
})

test('formatDay shows the day it was given', () => {
  expect(formatDay('2026-11-22', { weekday: 'short', month: 'short', day: 'numeric' })).toBe('Sun, Nov 22')
})
