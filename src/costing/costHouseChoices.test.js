// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { costHouse, InvalidHouseDetailsError } from './index.js'
import { getUnitCosts as realGetUnitCosts } from '../costSystem/index.js'

const CATS = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']
const houseDetails = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const allPicks = {
  aboveGroundWalls: { kind: 'rsiLevel', rsi: 3.96 }, belowGradeWalls: { rsi: 3.9 }, windowsDoors: { u: 1.22 },
  airtightness: { ach: 1.5 }, ventilation: { sre: 75 }, waterHeating: { type: 'dhwElectric|2.35' },
}
const cost = (over = {}) => costHouse({ houseDetails, designPicks: allPicks, baselineId: 'typicalTier2', ...over })

describe('costHouse on the five choices', () => {
  it('prices every category of the worked house with all six cards picked', async () => {
    const r = await cost()
    for (const c of CATS) {
      expect(r.houses.design[c].status, c).toBe('costed')
      expect(r.houses.baseline[c].status, c).toBe('costed')
      expect(r.differences[c], c).not.toBeNull()
    }
  })

  it('an all-null designPicks gives every difference 0', async () => {
    const r = await cost({ designPicks: Object.fromEntries(CATS.map((c) => [c, null])) })
    for (const c of CATS) expect(r.differences[c].exact.value, c).toBe(0)
    expect(r.differences.house.exact.value).toBe(0)
    expect(r.differences.house.display.value).toBe(0)
  })

  it('asks at most 12 times, each request holding one category of one house', async () => {
    const r = await cost()
    expect(r.requests.length).toBeLessThanOrEqual(12)
    const keys = r.requests.map((q) => `${q.category}|${q.house}`)
    expect(new Set(keys).size).toBe(keys.length)
    for (const q of r.requests) {
      const record = r.houses[q.house][q.category]
      const count = q.category === 'aboveGroundWalls' ? record.layers.length : record.items.length
      expect(q.request.targets, `${q.category} ${q.house}`).toHaveLength(count)
    }
  })

  it('the house difference is the sum of the category differences', async () => {
    const r = await cost()
    const sum = CATS.reduce((s, c) => s + (r.differences[c]?.exact.value ?? 0), 0)
    expect(r.differences.house.exact.value).toBeCloseTo(sum, 6)
  })

  it('a slab has no below-grade wall: notApplicable, no request for it', async () => {
    const r = await cost({ houseDetails: { ...houseDetails, foundation: 'slab' } })
    expect(r.houses.design.belowGradeWalls.status).toBe('notApplicable')
    expect(r.differences.belowGradeWalls).toBeNull()
    expect(r.requests.filter((q) => q.category === 'belowGradeWalls')).toEqual([])
  })

  it('choices that name no stored house throw InvalidHouseDetailsError naming the field', async () => {
    await expect(cost({ houseDetails: { ...houseDetails, storeys: 3 } })).rejects.toThrow(InvalidHouseDetailsError)
    await expect(cost({ houseDetails: { ...houseDetails, storeys: 3 } })).rejects.toThrow(/storeys/)
    await expect(cost({ houseDetails: undefined })).rejects.toThrow(InvalidHouseDetailsError)
  })

  it('an own price changes the cost without a second ask', async () => {
    const base = await cost()
    const item = base.houses.design.windowsDoors.items[0]
    const own = [{ option: item.from, context: item.item.context, material: 1, labour: 1, unit: '$/sqft', typedOn: '2026-12-17' }]
    const r = await cost({ ownPrices: own })
    expect(r.houses.design.windowsDoors.cost.value).not.toBe(base.houses.design.windowsDoors.cost.value)
    expect(r.requests).toEqual(base.requests)
  })

  it('an item with no takeoffUnit is a programming error at the seam', async () => {
    await expect(realGetUnitCosts([{ itemId: 'wall.strapping.1x3_16oc' }])).rejects.toThrow(/takeoffUnit/)
  })
})
