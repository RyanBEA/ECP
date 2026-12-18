// @vitest-environment node
// The Cost tab's links and marks read in both themes: WCAG contrast from the theme tokens in App.css, 4.5:1 for text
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

// [what, selector of the foreground rule, foreground property, background token, minimum]
const PAIRS = [
  ['placeholder links', '.cost-placeholder-left a', 'color', 'var(--body-bg)', 4.5],
  ['"your price" pill', '.cost-your-price', 'color', 'var(--own-line-bg)', 4.5],
  ['"Reset all" on the own-price line', '.cost-own-line button', 'color', 'var(--own-line-bg)', 4.5],
  ['"Use my own prices" in an opened category', '.cost-own-line button', 'color', 'var(--card-bg)', 4.5],
  ['the answered check', '.cost-q-check', 'color', 'var(--success)', 3],
  ['the Next pill', '.cost-q-next', 'color', ruleValue('.cost-q-next', 'background'), 4.5],
]

describe.each([['light', light], ['dark', dark]])('%s theme', (_, theme) => {
  it.each(PAIRS)('%s reads', (what, selector, property, background, minimum) => {
    const fg = colourOf(theme, ruleValue(selector, property))
    const bg = colourOf(theme, background)
    expect(contrast(fg, bg), `${what}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(minimum)
  })
})
