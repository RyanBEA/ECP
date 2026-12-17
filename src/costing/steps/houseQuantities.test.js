import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import { storedHouse } from './storedHouse.js'
import { houseQuantities, hrvSizeClass } from './quantities.js'

const base = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const q = (d) => houseQuantities(storedHouse({ ...base, ...d }, builtIn), builtIn)

describe('houseQuantities (M1, M5, M6, M10)', () => {
  it('the worked house', () => {
    const r = q({})
    expect(r.perimeterFt).toBe(126)
    expect(r.storeyWallSqFt).toBe(2268)
    expect(r.rimJoistSqFt).toBe(252)
    expect(r.openingsSqFt).toBeCloseTo(442.26, 6)
    expect(r.opaqueWallSqFt).toBeCloseTo(2077.74, 6)
    expect(r.doorAreaSqFt).toBe(40)
    expect(r.windowAreaSqFt).toBeCloseTo(402.26, 6)
    expect(r.doors).toBe(2)
    expect(r.belowGradeWallSqFt).toBe(1008)
    expect(r.heatedVolumeM3).toBeCloseTo(728.87, 2)
  })
  it('a row middle takes its party walls off the perimeter', () => {
    expect(q({ houseType: 'rowMiddle' }).perimeterFt).toBe(66)
  })
  it('a slab has no below-grade wall and one fewer rim joist', () => {
    const r = q({ foundation: 'slab' })
    expect(r.belowGradeWallSqFt).toBeNull()
    expect(r.rimJoistSqFt).toBe(126)
  })
  it('a crawl space has no below-grade wall, and no volume below grade', () => {
    const r = q({ foundation: 'crawlSpace' })
    expect(r.belowGradeWallSqFt).toBeNull()
    expect(r.rimJoistSqFt).toBe(252)
    expect(r.heatedVolumeM3).toBeCloseTo(1980 * 9 * 0.0283168, 2)
  })
  it('a mini-home', () => {
    const r = q({ houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace' })
    expect(r.perimeterFt).toBe(176)
    expect(r.rimJoistSqFt).toBe(176)
    expect(r.belowGradeWallSqFt).toBeNull()
  })
})

describe('hrvSizeClass (M7)', () => {
  it('picks the smallest class at or above the bedroom maximum', () => {
    expect(hrvSizeClass(3, builtIn.settings)).toBe(45)
    expect(hrvSizeClass(1, builtIn.settings)).toBe(30)
    expect(hrvSizeClass(5, builtIn.settings)).toBe(45)
  })
  it('throws for a bedroom count not in the table', () => {
    expect(() => hrvSizeClass(6, builtIn.settings)).toThrow(/bedrooms/)
  })
})
