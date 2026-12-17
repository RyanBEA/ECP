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
    const own = [{ option: item.from.value, context: item.item.value.context, material: 1, labour: 1, unit: '$/sqft', typedOn: '2026-12-17' }]
    const r = await cost({ ownPrices: own })
    expect(r.houses.design.windowsDoors.cost.value).not.toBe(base.houses.design.windowsDoors.cost.value)
    expect(r.requests).toEqual(base.requests)
  })

  it('an item with no takeoffUnit is a programming error at the seam', async () => {
    await expect(realGetUnitCosts([{ itemId: 'wall.strapping.1x3_16oc' }])).rejects.toThrow(/takeoffUnit/)
  })

  describe('an own price on a wall layer', () => {
    const xps2 = {
      wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
      cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
    }
    const ci = (house) => house.aboveGroundWalls.layers.find((l) => l.slot === 'continuousInsulation')
    const ownFor = (layer, prices) => [{ option: layer.match.from.split('#')[1], context: layer.item.value.context, unit: '$/sqft', typedOn: '2026-12-17', ...prices }]

    it('changes the design wall cost, with the returned value beside it, and asks no more', async () => {
      const picks = { ...allPicks, aboveGroundWalls: { kind: 'built', wall: xps2 } }
      const base = await cost({ designPicks: picks })
      const own = await cost({ designPicks: picks, ownPrices: ownFor(ci(base.houses.design), { material: 3, labour: 2 }) })
      const layer = ci(own.houses.design)
      expect(layer.unitCost.own.value).toMatchObject({ total: 5 })
      expect(layer.unitCost.returned.value).toBe(ci(base.houses.design).unitCost.returned.value)
      expect(layer.unitCost.used.value).toBe(5)
      expect(own.houses.design.aboveGroundWalls.cost.value).toBeCloseTo(
        base.houses.design.aboveGroundWalls.cost.value + (5 - layer.unitCost.returned.value) * own.quantities.opaqueWallAreaSqFt.value, 6)
      expect(own.houses.baseline.aboveGroundWalls.cost.value).toBe(base.houses.baseline.aboveGroundWalls.cost.value) // another option
      expect(own.requests).toEqual(base.requests)
    })

    it('applies in both houses wherever the option appears', async () => {
      const picks = Object.fromEntries(CATS.map((c) => [c, null])) // both houses on the baseline wall
      const base = await cost({ designPicks: picks })
      const own = await cost({ designPicks: picks, ownPrices: ownFor(ci(base.houses.baseline), { total: 9 }) })
      for (const h of ['design', 'baseline']) {
        expect(ci(own.houses[h]).unitCost.used.value).toBe(9)
        expect(own.houses[h].aboveGroundWalls.cost.value).not.toBe(base.houses[h].aboveGroundWalls.cost.value)
      }
      expect(own.differences.aboveGroundWalls.exact.value).toBe(0)
      expect(own.requests).toEqual(base.requests)
    })
  })

  it('records the five choices as user and the stored house they resolve to as built in', async () => {
    const r = await cost()
    const d = r.inputs.houseDetails
    expect(d.choices.storeys).toEqual({ value: 2, unit: null, kind: 'user' })
    expect(d.storedHouse.frontageFt).toMatchObject({ value: 33, kind: 'builtIn', from: 'data/cost/house-defaults.yaml#houses.singleDetached.2.under2000.frontageFt' })
    expect(d.windowsFraction).toMatchObject({ value: 0.195, kind: 'builtIn', from: 'data/cost/house-defaults.yaml#windowsFractions.typical' })
  })
})
