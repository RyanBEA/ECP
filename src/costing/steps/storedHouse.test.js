import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import { storedHouse } from './storedHouse.js'
import { InvalidHouseDetailsError } from '../index.js'

const base = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }

describe('storedHouse', () => {
  it('names the stored house from the choices and returns the band fraction', () => {
    const r = storedHouse(base, builtIn)
    expect(r.house.id).toBe('singleDetached.2.under2000')
    expect(r.house).toMatchObject({ frontageFt: 33, depthFt: 30, partyWalls: 0, bedrooms: 3, tankSizeGal: 50, floorAreaSqFt: 1980 })
    expect(r.windowsFraction).toBe(0.195)
    expect(r.foundation).toBe('basement')
    expect(r.rimJoistCount).toBe(2)
  })

  it('counts rim joists as framed floor assemblies', () => {
    expect(storedHouse({ ...base, foundation: 'slab' }, builtIn).rimJoistCount).toBe(1)
    expect(storedHouse({ ...base, foundation: 'crawlSpace' }, builtIn).rimJoistCount).toBe(2)
    expect(storedHouse({ ...base, storeys: 1, foundation: 'slab' }, builtIn).rimJoistCount).toBe(0)
    expect(storedHouse({ ...base, storeys: 1, foundation: 'basement' }, builtIn).rimJoistCount).toBe(1)
  })

  it('reads the fraction for each windows band', () => {
    expect(storedHouse({ ...base, windowsBand: 'fewer' }, builtIn).windowsFraction).toBe(0.14)
    expect(storedHouse({ ...base, windowsBand: 'more' }, builtIn).windowsFraction).toBe(0.25)
  })

  it('has every one of the 12 stored houses, with party walls by house type', () => {
    for (const [houseType, walls] of [['singleDetached', 0], ['rowEnd', 1], ['rowMiddle', 2]]) {
      for (const storeys of [1, 2]) {
        for (const sizeBand of ['under2000', 'atLeast2000']) {
          const r = storedHouse({ houseType, storeys, sizeBand, windowsBand: 'typical', foundation: 'basement' }, builtIn)
          expect(r.house.id).toBe(`${houseType}.${storeys}.${sizeBand}`)
          expect(r.house.partyWalls).toBe(walls)
        }
      }
    }
  })

  it('a mini-home has one rim joist and sits on a crawl space', () => {
    const r = storedHouse({ houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', windowsBand: 'typical', foundation: 'crawlSpace' }, builtIn)
    expect(r.house.id).toBe('miniHome')
    expect(r.house).toMatchObject({ frontageFt: 16, depthFt: 72, storeyHeightFt: 8, bedrooms: 2, tankSizeGal: 40 })
    expect(r.rimJoistCount).toBe(1)
    expect(r.foundation).toBe('crawlSpace')
  })

  it('rejects a mini-home with another foundation or storeys', () => {
    const mini = { houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', windowsBand: 'typical', foundation: 'crawlSpace' }
    expect(() => storedHouse({ ...mini, foundation: 'basement' }, builtIn)).toThrow(InvalidHouseDetailsError)
    expect(() => storedHouse({ ...mini, storeys: 2 }, builtIn)).toThrow(InvalidHouseDetailsError)
    expect(() => storedHouse({ ...mini, sizeBand: 'under2000' }, builtIn)).toThrow(/sizeBand/)
  })

  it('a non-mini-home cannot take the mini-home size', () => {
    const bad = { ...base, sizeBand: 'miniHome' }
    expect(() => storedHouse(bad, builtIn)).toThrow(InvalidHouseDetailsError)
    expect(() => storedHouse(bad, builtIn)).toThrow(/sizeBand/)
  })

  it('rejects foundation none for every house type', () => {
    for (const houseType of ['singleDetached', 'rowEnd', 'rowMiddle', 'miniHome']) {
      expect(() => storedHouse({ ...base, houseType, foundation: 'none' }, builtIn)).toThrow(/foundation.*basement, crawlSpace, slab/)
    }
  })

  it('names the missing or invalid field and the valid values', () => {
    const { windowsBand, ...noBand } = base
    expect(() => storedHouse(noBand, builtIn)).toThrow(InvalidHouseDetailsError)
    expect(() => storedHouse(noBand, builtIn)).toThrow(/windowsBand.*fewer, typical, more/)
    expect(() => storedHouse({ ...base, storeys: 3 }, builtIn)).toThrow(/storeys.*1, 2/)
    expect(() => storedHouse({ ...base, houseType: 'castle' }, builtIn)).toThrow(/houseType.*singleDetached/)
    expect(() => storedHouse(undefined, builtIn)).toThrow(InvalidHouseDetailsError)
  })
})
