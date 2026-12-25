import { expect, test } from 'vitest'
import { chipTextColor, contrastRatio } from './colors'

test('contrastRatio runs from 1 to 21, in either order', () => {
  expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1)
  expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21)
  expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21)
})

test.each([
  ['#000000', '#ffffff'],
  ['#C8102E', '#ffffff'],
  ['#ffffff', '#141318'],
  ['#FFCB05', '#141318'],
])('text on %s is %s', (background, text) => {
  expect(chipTextColor(background)).toBe(text)
})
