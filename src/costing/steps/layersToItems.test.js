// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import wallToLayers from './wallToLayers.js'
import layersToItems from './layersToItems.js'

const worked = {
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
}
const items = (wall) => layersToItems(wallToLayers(wall, builtIn).layers, builtIn)

describe('layersToItems', () => {
  it('the worked-example design maps to the eight item IDs', () => {
    const r = items(worked)
    expect(r.status).toBe('ok')
    expect(r.layers.map((l) => l.item.itemId)).toEqual([
      'wall.cladding.vinyl_siding', 'wall.strapping.1x3_16oc', 'wall.continuous_insulation.xps_iv_2in',
      'wall.sheathing.waferboard_osb_7_16in', 'wall.framing.stud_2x6_16oc', 'wall.cavity_insulation.r24_batt_2x6',
      'wall.control_layer.poly_vapour_6mil', 'wall.interior_finish.gypsum_1_2in',
    ])
    expect(r.layers.every((l) => l.match === 'exact' && !('standsInFor' in l))).toBe(true)
    expect(r.layers.every((l) => l.item.context === undefined)).toBe(true)
  })

  it('a 3 in polyiso layer is a nearest match with standsInFor', () => {
    const r = items({ ...worked, contInsType: 'Polyiso', contInsThickness: '3"' })
    const l = r.layers.find((x) => x.slot === 'continuousInsulation')
    expect(l.match).toBe('nearest')
    expect(l.standsInFor.length).toBeGreaterThan(0)
  })

  it('a double-stud fill carries installed_depth_in, in inches, as computed', () => {
    const r = items({
      wallType: 'wood', assemblyType: 'doubleStud', studSpacing: '16"', outerStud: '2x4', innerStud: '2x4',
      plate: '2x10', doubleStudMaterial: 'Loose Fill Cellulose',
    })
    const fills = r.layers.filter((l) => l.slot === 'cavityInsulation' || l.slot === 'gapFill')
    const depths = fills.map((l) => l.item.context.installed_depth_in)
    ;[3.5039, 2.2441, 3.5039].forEach((d, i) => expect(depths[i]).toBeCloseTo(d, 4))
    // unrounded: the outer cavity is 89 mm / 25.4
    expect(depths[0]).toBe(89 / 25.4)
  })

  it('a layer whose key is missing from the lookup gives notCosted naming it', () => {
    const layers = wallToLayers(worked, builtIn).layers.map((l) =>
      l.slot === 'cladding' ? { ...l, lookup: { section: 'cladding', key: 'nope' } } : l)
    expect(layersToItems(layers, builtIn)).toEqual({ status: 'notCosted', reason: 'no lookup row for cladding "nope"' })
  })
})
