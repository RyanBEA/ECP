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
  it('a tie carrying floating-point noise still rounds away from zero', () => {
    expect(roundForDisplay(749.9999999999999, 500)).toBe(1000)
    expect(roundForDisplay(-749.9999999999999, 500)).toBe(-1000)
    expect(roundForDisplay(750.0000000000001, 500)).toBe(1000)
    expect(roundForDisplay(249.99999999999997, 500)).toBe(500)
    expect(roundForDisplay(150.00000000000003, 100)).toBe(200)
    expect(roundForDisplay(149.99999999999997, 100)).toBe(200)
  })
  it('a figure a real cent below a tie still rounds down', () => {
    expect(roundForDisplay(749.99, 500)).toBe(500)
    expect(roundForDisplay(-749.99, 500)).toBe(-500)
    expect(roundForDisplay(249.99, 500)).toBe(0)
  })
  it('half a cent or more above a tie boundary is taken to the cent first', () => {
    expect(roundForDisplay(749.995, 500)).toBe(1000)
    expect(roundForDisplay(749.994, 500)).toBe(500)
  })
  it('works with a rounding unit of 100 and of 0.5', () => {
    expect(roundForDisplay(4802.49, 100)).toBe(4800)
    expect(roundForDisplay(4850, 100)).toBe(4900)
    expect(roundForDisplay(0.75, 0.5)).toBe(1)
  })
  it('throws on a rounding unit that is not a whole number of cents', () => {
    expect(() => roundForDisplay(1, 0.005)).toThrow()
    expect(() => roundForDisplay(1, 33.333)).toThrow()
  })
})
