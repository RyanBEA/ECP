// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import { resolveHouseDetails, opaqueWallArea } from './quantities.js'

const area = (details) => opaqueWallArea(resolveHouseDetails(details, builtIn))

describe('opaqueWallArea (M1)', () => {
  it('the default single detached house', () => {
    const a = area({ houseType: 'singleDetached' })
    expect(a.perimeterFt).toBeCloseTo(126, 2)
    expect(a.storeyWallSqFt).toBeCloseTo(2268, 2)
    expect(a.rimJoistSqFt).toBeCloseTo(252, 2)
    expect(a.openingsSqFt).toBeCloseTo(385.56, 2)
    expect(a.opaqueWallSqFt).toBeCloseTo(2134.44, 2)
  })
  it('no rim joists', () => {
    expect(area({ houseType: 'singleDetached', rimJoistCount: 0 }).opaqueWallSqFt).toBeCloseTo(1882.44, 2)
  })
  it('1.5 storeys scales linearly', () => {
    expect(area({ houseType: 'singleDetached', storeys: 1.5 }).storeyWallSqFt).toBeCloseTo(1701, 2)
  })
})

describe('resolveHouseDetails', () => {
  it('missing or non-object houseDetails throws a clear error naming the house types', () => {
    for (const bad of [undefined, null, 'singleDetached', ['singleDetached']]) {
      expect(() => resolveHouseDetails(bad, builtIn)).toThrow(/houseDetails is required.*singleDetached/)
    }
  })

  it('marks supplied fields user and defaulted fields builtIn with their source', () => {
    const d = resolveHouseDetails({ houseType: 'singleDetached', storeys: 3 }, builtIn)
    expect(d.houseType).toEqual({ value: 'singleDetached', unit: null, kind: 'user' })
    expect(d.storeys).toEqual({ value: 3, unit: 'storeys', kind: 'user' })
    expect(d.footprintLengthFt).toEqual({
      value: 33, unit: 'ft', kind: 'builtIn', from: 'data/cost/house-defaults.yaml#singleDetached.footprintLengthFt',
    })
    expect(d.glazingFraction.unit).toBe('fraction')
    expect(d.rimJoistCount.unit).toBe('count')
    expect(d.rimJoistHeightFt.unit).toBe('ft')
  })
  it.each([
    [{ storeys: 0 }, 'storeys'],
    [{ footprintWidthFt: -30 }, 'footprintWidthFt'],
    [{ glazingFraction: 1.2 }, 'glazingFraction'],
    [{ storeyHeightFt: '9' }, 'storeyHeightFt'],
    [{ footprintLengthFt: NaN }, 'footprintLengthFt'],
    [{ glazingFraction: 1 }, 'glazingFraction'],
    [{ rimJoistCount: 1.5 }, 'rimJoistCount'],
    [{ rimJoistCount: -1 }, 'rimJoistCount'],
    [{ rimJoistHeightFt: -1 }, 'rimJoistHeightFt'],
    [{ bogus: 1 }, 'bogus'],
  ])('%j throws naming %s', (extra, field) => {
    expect(() => resolveHouseDetails({ houseType: 'singleDetached', ...extra }, builtIn)).toThrow(field)
  })
  it('accepts zero glazing, rim joist count and rim joist height', () => {
    expect(() => resolveHouseDetails(
      { houseType: 'singleDetached', glazingFraction: 0, rimJoistCount: 0, rimJoistHeightFt: 0 }, builtIn)).not.toThrow()
  })
  it('unknown or missing houseType throws, listing the valid ones', () => {
    expect(() => resolveHouseDetails({ houseType: 'castle' }, builtIn)).toThrow(/castle.*singleDetached/)
    expect(() => resolveHouseDetails({}, builtIn)).toThrow(/houseType.*singleDetached/)
  })
  it('the same checks apply to defaulted values', () => {
    const bad = { ...builtIn, houseDefaults: { x: { ...builtIn.houseDefaults.singleDetached, storeys: 0 } } }
    expect(() => resolveHouseDetails({ houseType: 'x' }, bad)).toThrow('storeys')
  })
})
