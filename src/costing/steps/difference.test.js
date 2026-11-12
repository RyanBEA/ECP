// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import wallToLayers from './wallToLayers.js'
import layersToItems from './layersToItems.js'
import costWall from './costWall.js'
import difference from './difference.js'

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
const AREA = 2134.44
const cost = (wall) => {
  const layers = layersToItems(wallToLayers(wall, builtIn).layers, builtIn).layers
  const entries = layers.map((l) => ({
    target_id: l.item.itemId, amount_overall: UNIT_COSTS[l.item.itemId], resolution_applied: { target_match: 'exact' },
  }))
  return costWall(layers, entries, AREA)
}
const d = difference(cost(design), cost({ ...design, contInsThickness: '1"' }), AREA)
const row = (slot) => d.madeOf.find((r) => r.slot === slot)

describe('difference (M3)', () => {
  it('exact is design minus baseline', () => {
    expect(d.exact).toBeCloseTo(4802.49, 2)
  })
  it('continuous insulation differs by 1.30 per sq ft', () => {
    const r = row('continuousInsulation')
    expect(r.unitDifference).toBeCloseTo(1.3, 6)
    expect(r.difference).toBeCloseTo(2774.77, 2)
    expect(r.same).toBe(false)
    expect(r.design.itemId).toBe('wall.continuous_insulation.xps_iv_2in')
    expect(r.baseline.itemId).toBe('wall.continuous_insulation.xps_iv_1in')
  })
  it('strapping exists only in the design', () => {
    const r = row('strapping')
    expect(r.baseline).toBeNull()
    expect(r.design.unitCost).toBe(0.95)
    expect(r.unitDifference).toBeCloseTo(0.95, 6)
    expect(r.difference).toBeCloseTo(2027.72, 2)
    expect(r.same).toBe(false)
  })
  it('the other six rows are the same with no difference', () => {
    const others = d.madeOf.filter((r) => r.slot !== 'continuousInsulation' && r.slot !== 'strapping')
    expect(others).toHaveLength(6)
    for (const r of others) { expect(r.same).toBe(true); expect(r.difference).toBe(0) }
  })
  it('rows follow the design order, and the parts sum to exact', () => {
    expect(d.madeOf.map((r) => r.slot)).toEqual(cost(design).layers.map((l) => l.slot))
    expect(d.madeOf.reduce((s, r) => s + r.difference, 0)).toBeCloseTo(d.exact, 2)
  })
  it('a layer only the baseline has comes after the design rows, as a negative', () => {
    const r = difference(cost({ ...design, contInsThickness: '1"' }), cost(design), AREA)
    const strap = r.madeOf[r.madeOf.length - 1]
    expect(strap.slot).toBe('strapping')
    expect(strap.design).toBeNull()
    expect(strap.difference).toBeCloseTo(-2027.72, 2)
    expect(r.exact).toBeCloseTo(-4802.49, 2)
  })
  it('different items at equal unit cost are not the same, with zero difference', () => {
    const a = cost(design)
    const b = {
      ...a,
      layers: a.layers.map((l) => (l.slot === 'cladding' ? { ...l, item: { itemId: 'wall.cladding.other' } } : l)),
    }
    const r = difference(a, b, AREA).madeOf.find((x) => x.slot === 'cladding')
    expect(r.same).toBe(false)
    expect(r.difference).toBe(0)
  })
  it('same itemId with different context is not the same', () => {
    const a = cost(design)
    const withCtx = (n) => ({
      ...a, layers: a.layers.map((l) => (l.slot === 'cladding' ? { ...l, item: { ...l.item, context: { installed_depth_in: n } } } : l)),
    })
    expect(difference(withCtx(1), withCtx(2), AREA).madeOf.find((x) => x.slot === 'cladding').same).toBe(false)
    expect(difference(withCtx(1), withCtx(1), AREA).madeOf.find((x) => x.slot === 'cladding').same).toBe(true)
  })
  it('null when either side is notCosted', () => {
    const nc = { status: 'notCosted', reason: 'x' }
    expect(difference(nc, cost(design), AREA)).toBeNull()
    expect(difference(cost(design), nc, AREA)).toBeNull()
  })
})
