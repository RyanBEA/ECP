// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import wallToLayers from './wallToLayers.js'
import layersToItems from './layersToItems.js'
import costWall from './costWall.js'

const UNIT_COSTS = {
  'wall.cladding.vinyl_siding': 4.05, 'wall.strapping.1x3_16oc': 0.95,
  'wall.continuous_insulation.xps_iv_2in': 2.9, 'wall.continuous_insulation.xps_iv_1in': 1.6,
  'wall.sheathing.waferboard_osb_7_16in': 0.85, 'wall.framing.stud_2x6_16oc': 3.5,
  'wall.cavity_insulation.r24_batt_2x6': 1.6, 'wall.control_layer.poly_vapour_6mil': 0.23,
  'wall.interior_finish.gypsum_1_2in': 1.65,
}
const design = {
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
}
const layersOf = (wall) => layersToItems(wallToLayers(wall, builtIn).layers, builtIn).layers
const entriesFor = (layers) => layers.map((l) => ({
  target_id: l.item.itemId, amount_overall: UNIT_COSTS[l.item.itemId], resolution_applied: { target_match: 'exact' },
}))
const AREA = 2134.44

describe('costWall (M2)', () => {
  it('the design wall: 15.73 per sq ft, $33,574.74', () => {
    const layers = layersOf(design)
    const r = costWall(layers, entriesFor(layers), AREA)
    expect(r.status).toBe('costed')
    expect(r.unitTotal).toBeCloseTo(15.73, 6)
    expect(r.cost).toBeCloseTo(33574.74, 2)
    for (const l of r.layers) expect(l.cost).toBeCloseTo(l.unitCost * AREA, 6)
  })
  it('the baseline wall: 13.48 per sq ft, $28,772.25', () => {
    const layers = layersOf({ ...design, contInsThickness: '1"' })
    const r = costWall(layers, entriesFor(layers), AREA)
    expect(r.unitTotal).toBeCloseTo(13.48, 6)
    expect(r.cost).toBeCloseTo(28772.25, 2)
  })
  it('each costed layer keeps its input layer, entry and drawnFrom', () => {
    const layers = layersOf(design)
    const entries = entriesFor(layers)
    const r = costWall(layers, entries, AREA)
    r.layers.forEach((l, i) => {
      expect(l).toMatchObject(layers[i])
      expect(l.unitCost).toBe(entries[i].amount_overall)
      expect(l.entry).toBe(entries[i])
      expect(l.drawnFrom).toEqual({ target_match: 'exact' })
    })
  })
  it('a noEstimate entry gives notCosted naming the first such item', () => {
    const layers = layersOf(design)
    const entries = entriesFor(layers)
    entries[2] = { noEstimate: true, derivation: 'nothing to draw from' }
    entries[4] = { noEstimate: true, derivation: 'later one' }
    expect(costWall(layers, entries, AREA)).toEqual({
      status: 'notCosted', reason: 'no estimate for wall.continuous_insulation.xps_iv_2in: nothing to draw from',
    })
  })
  it('throws when entries and layers differ in length', () => {
    const layers = layersOf(design)
    expect(() => costWall(layers, entriesFor(layers).slice(1), AREA)).toThrow()
  })
})
