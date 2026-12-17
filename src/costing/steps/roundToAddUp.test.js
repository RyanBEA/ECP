// @vitest-environment node
import { describe, it, expect } from 'vitest'
import roundToAddUp from './roundToAddUp.js'

const sum = (list) => list.reduce((a, b) => a + b, 0)

describe('roundToAddUp (M9)', () => {
  it('the methodology worked example: three categories against a shown +$6,500', () => {
    expect(roundToAddUp([4802.49, 1210, 620], 6500, 500)).toEqual([5000, 1000, 500])
  })

  it('a tie on the remainder goes to the larger exact figure in absolute terms, then to list order', () => {
    // 200 and 700 floor to 0 and 500, both with remainder 200; the target needs one more unit: the larger exact wins.
    expect(roundToAddUp([200, 700], 1000, 500)).toEqual([0, 1000])
    expect(roundToAddUp([700, 200], 1000, 500)).toEqual([1000, 0])
    // Same exact size and remainder: list order.
    expect(roundToAddUp([200, 200], 500, 500)).toEqual([500, 0])
    expect(roundToAddUp([-200, 200], 0, 500)).toEqual([0, 0])
  })

  it('negative figures round down towards minus infinity and still add up', () => {
    const out = roundToAddUp([-380, 1290], 1000, 500)
    expect(sum(out)).toBe(1000)
    out.forEach((v, i) => expect(Math.abs(v - [-380, 1290][i])).toBeLessThan(500))
  })

  it('takes each figure to the cent first, so float noise cannot move a remainder', () => {
    // 749.9999999999 is $750.00 to the cent, so it ties with 750 exactly and list order decides.
    expect(roundToAddUp([749.9999999999, 750], 1500, 500)).toEqual([1000, 500])
  })

  it('zero figures stay zero', () => {
    expect(roundToAddUp([0, 4802.49, 0], 5000, 500)).toEqual([0, 5000, 0])
  })

  it('refuses a target the list cannot reach', () => {
    expect(() => roundToAddUp([100, 100], 5000, 500)).toThrow(/cannot add up/i)
  })
})
