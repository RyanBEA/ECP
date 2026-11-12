// @vitest-environment node
import { describe, it, expect } from 'vitest'
import roundForDisplay from './roundForDisplay.js'

describe('roundForDisplay (M4)', () => {
  it('rounds to the nearest unit', () => {
    expect(roundForDisplay(4802.49, 500)).toBe(5000)
    expect(roundForDisplay(4235.49, 500)).toBe(4000)
  })
  it('halves round away from zero', () => {
    expect(roundForDisplay(750, 500)).toBe(1000)
    expect(roundForDisplay(-750, 500)).toBe(-1000)
    expect(roundForDisplay(250, 500)).toBe(500)
  })
  it('zero, and a small negative, give 0 and never -0', () => {
    expect(Object.is(roundForDisplay(0, 500), 0)).toBe(true)
    expect(Object.is(roundForDisplay(-100, 500), 0)).toBe(true)
  })
  it('throws on a bad unit or amount', () => {
    expect(() => roundForDisplay(1, 0)).toThrow()
    expect(() => roundForDisplay(1, -5)).toThrow()
    expect(() => roundForDisplay(1, '500')).toThrow()
    expect(() => roundForDisplay(NaN, 500)).toThrow()
    expect(() => roundForDisplay('1', 500)).toThrow()
  })
})
