// @vitest-environment node
// Restyle pairs: the quiet text and the opened-category ground read in both themes.
// (helpers copied from contrast.test.js) The Cost tab's links and marks read in both themes: WCAG contrast from the theme tokens in App.css, 4.5:1 for text
// and 3:1 for a mark that is not text.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'

const css = readFileSync(new URL('../../App.css', import.meta.url), 'utf8')

function tokensOf(selector) {
  const block = new RegExp(`(^|\\n)${selector.replace('.', '\\.')} \\{([^}]*)\\}`).exec(css)[2]
  return Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}
const light = tokensOf(':root')
const dark = { ...light, ...tokensOf('.dark') }
const resolve = (theme, value) => {
  const ref = /^var\(--([a-z0-9-]+)\)$/.exec(value)
  return ref ? resolve(theme, theme[ref[1]]) : value
}
const luminance = (hex) => {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
// The colour a rule gives a property, as written in App.css.
const ruleValue = (selector, property) => {
  const rule = css.split('\n').find((line) => line.startsWith(`${selector} {`) || line.startsWith(`${selector},`))
  return new RegExp(`(^|[ {;])${property}:\\s*([^;]+);`).exec(rule)[2].trim()
}
const colourOf = (theme, value) => { const c = resolve(theme, value); return c === 'white' ? '#ffffff' : c }

const PAIRS = [
  ['quiet text on a card', 'var(--cost-quiet)', 'var(--card-bg)', 4.5],
  ['quiet text on the opened-category ground', 'var(--cost-quiet)', 'var(--cost-ground)', 4.5],
  ['primary text on the opened-category ground', 'var(--text-primary)', 'var(--cost-ground)', 4.5],
  ['answer text on the basis band', 'var(--answer-text)', 'var(--answer-band)', 4.5],
  ['quiet text on the lavender own-prices fill', 'var(--cost-quiet)', 'var(--own-line-bg)', 4.5],
  ['body grey on the lavender own-prices fill', 'var(--gray-700)', 'var(--own-line-bg)', 4.5],
  ['own-prices count on the lavender fill (1.05rem bold, not large text)', 'var(--link)', 'var(--own-line-bg)', 4.5],
  ['own-price input border on a card (WCAG 1.4.11)', 'var(--own-field-edge)', 'var(--card-bg)', 3],
]

describe.each([['light', light], ['dark', dark]])('%s theme', (_, theme) => {
  it.each(PAIRS)('%s reads', (what, fgToken, bgToken, minimum) => {
    const fg = colourOf(theme, fgToken)
    const bg = colourOf(theme, bgToken)
    expect(contrast(fg, bg), `${what}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(minimum)
  })
})

describe.each([['light', light], ['dark', dark]])('%s theme: dark-pass pairs', (_, theme) => {
  it('the total figure reads on its card', () => {
    const fg = colourOf(theme, ruleValue('.cost-total .cost-cat-figure', 'color'))
    expect(contrast(fg, colourOf(theme, 'var(--card-bg)')), fg).toBeGreaterThanOrEqual(4.5)
  })
  it('the bar mark shows on its track (WCAG 1.4.11)', () => {
    const fg = colourOf(theme, ruleValue('.cost-bar', 'background'))
    const bg = colourOf(theme, ruleValue('.cost-bar-track', 'background'))
    expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(3)
  })
  it('a pressed answer button reads', () => {
    const bg = colourOf(theme, ruleValue('.cost-q-button[aria-pressed="true"]', 'background'))
    expect(contrast('#ffffff', bg), bg).toBeGreaterThanOrEqual(4.5)
  })
  it('the Next pill reads', () => {
    const bg = colourOf(theme, ruleValue('.cost-q-next', 'background'))
    expect(contrast('#ffffff', bg), bg).toBeGreaterThanOrEqual(4.5)
  })
})

describe.each([['light', light], ['dark', dark]])('%s theme: opened category', (_, theme) => {
  it('"Use my own prices" reads on its lavender fill', () => {
    const fg = colourOf(theme, ruleValue('.cost-own-toggle', 'color'))
    const bg = colourOf(theme, ruleValue('.cost-own-toggle', 'background'))
    expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
  })
  it('the sign word of a quiet figure and the layer table head read on their grey', () => {
    const fg = colourOf(theme, 'var(--cost-quiet)')
    expect(contrast(fg, colourOf(theme, 'var(--gray-50)')), 'quiet on gray-50').toBeGreaterThanOrEqual(4.5)
  })
})

describe('own-price input border', () => {
  it('uses the field-edge token, not the lavender hairline', () => {
    expect(ruleValue('.cost-price-field input', 'border')).toContain('var(--own-field-edge)')
  })
})
