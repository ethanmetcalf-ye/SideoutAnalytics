// Colour helpers for team chips.

const WHITE = '#ffffff'
const INK = '#141318'

// One sRGB channel ('#RRGGBB' offset 1, 3 or 5), linearised per WCAG 2.
function linearChannel(hex: string, offset: number): number {
  const c = parseInt(hex.slice(offset, offset + 2), 16) / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

// WCAG 2 relative luminance of a '#RRGGBB' colour, 0 (black) to 1 (white).
export function relativeLuminance(hex: string): number {
  return 0.2126 * linearChannel(hex, 1) + 0.7152 * linearChannel(hex, 3) + 0.0722 * linearChannel(hex, 5)
}

// WCAG 2 contrast ratio between two colours, 1 to 21.
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

// Returns '#ffffff' (white) or '#141318' (near-black), whichever contrasts more with the background.
export function chipTextColor(hex: string): string {
  return contrastRatio(hex, WHITE) >= contrastRatio(hex, INK) ? WHITE : INK
}
