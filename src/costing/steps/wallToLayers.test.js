// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import wallToLayers from './wallToLayers.js'
import layersToItems from './layersToItems.js'

const worked = {
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
}
const slots = (r) => r.layers.map((l) => l.slot)
const ds = (plate, extra = {}) => ({
  wallType: 'wood', assemblyType: 'doubleStud', studSpacing: '16"', outerStud: '2x4', innerStud: '2x4',
  plate, doubleStudMaterial: 'Loose Fill Cellulose', ...extra,
})

describe('wallToLayers', () => {
  it('the worked-example design has eight layers in order, exterior to interior', () => {
    const r = wallToLayers(worked, builtIn)
    expect(r.status).toBe('ok')
    expect(r.wallType).toBe('wood')
    expect(r.hasServiceWall).toBe(false)
    expect(slots(r)).toEqual(['cladding', 'strapping', 'continuousInsulation', 'sheathing', 'framing',
      'cavityInsulation', 'vapourBarrier', 'interiorFinish'])
  })

  it('Typical Tier 2 has the same layers without strapping', () => {
    const r = wallToLayers(builtIn.baselines.typicalTier2.aboveGroundWalls.wall, builtIn)
    expect(slots(r)).toEqual(['cladding', 'continuousInsulation', 'sheathing', 'framing',
      'cavityInsulation', 'vapourBarrier', 'interiorFinish'])
  })

  it('1 in of XPS gives no strapping; 1-1/2 in gives strapping', () => {
    expect(slots(wallToLayers({ ...worked, contInsThickness: '1"' }, builtIn))).not.toContain('strapping')
    expect(slots(wallToLayers({ ...worked, contInsThickness: '1-1/2"' }, builtIn))).toContain('strapping')
  })

  it('2x4+2x4 on 2x10 gives two framings and fills of 3.5, 3.5 and 2.25 in, summing to the plate depth', () => {
    const r = wallToLayers(ds('2x10'), builtIn)
    expect(slots(r)).toEqual(['cladding', 'sheathing', 'framing', 'cavityInsulation', 'gapFill', 'framing',
      'cavityInsulation', 'vapourBarrier', 'interiorFinish'].filter(Boolean))
    expect(r.layers.filter((l) => l.slot === 'framing').map((l) => l.instance)).toEqual([1, 2])
    const fills = r.layers.filter((l) => ['cavityInsulation', 'gapFill'].includes(l.slot))
    expect(fills.map((l) => l.depthIn)).toEqual([89 / 25.4, 57 / 25.4, 89 / 25.4])
    expect(fills.map((l) => l.depthIn).reduce((a, b) => a + b, 0)).toBeCloseTo(9.25, 2)
    expect(fills.every((l) => l.lookup.section === 'fill' && l.lookup.key === 'Loose Fill Cellulose')).toBe(true)
  })

  it('2x6+2x6 on 2x12 has a 6 mm gap', () => {
    const r = wallToLayers(ds('2x12', { outerStud: '2x6', innerStud: '2x6' }), builtIn)
    expect(r.layers.find((l) => l.slot === 'gapFill').depthIn).toBeCloseTo(6 / 25.4, 6)
  })

  it('a double stud never has continuous insulation or strapping, even if the selection carries it', () => {
    const r = wallToLayers(ds('2x10', { contInsType: 'XPS', contInsThickness: '2"' }), builtIn)
    expect(slots(r)).not.toContain('continuousInsulation')
    expect(slots(r)).not.toContain('strapping')
  })

  it('a service wall drops continuous insulation and the primary finish, adds its own layers', () => {
    const wall = {
      ...worked, hasServiceWall: true, serviceSpacing: '16"', serviceCavityMaterial: 'Fiberglass Batt',
      serviceCavityType: '2x4 R12', interiorLayerMaterial: 'osb_11',
    }
    const r = wallToLayers(wall, builtIn)
    expect(r.hasServiceWall).toBe(true)
    expect(slots(r)).toEqual(['cladding', 'sheathing', 'framing', 'cavityInsulation', 'vapourBarrier',
      'interiorLayer', 'serviceFraming', 'serviceCavityInsulation', 'interiorFinish'])
    expect(r.layers.find((l) => l.slot === 'interiorLayer').lookup).toEqual({ section: 'interior_layer', key: 'osb_11' })
    expect(r.layers.find((l) => l.slot === 'serviceFraming').lookup).toEqual({ section: 'service_framing', key: '2x4|16' })
    expect(r.layers.find((l) => l.slot === 'serviceCavityInsulation').lookup)
      .toEqual({ section: 'cavity_insulation', key: 'wood|Fiberglass Batt|2x4 R12' })
  })

  it('a service wall with rigid insulation as its interior layer keys on type and thickness', () => {
    const wall = {
      wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
      cavityType: '2x6 R20', hasServiceWall: true, serviceSpacing: '16"', serviceCavityMaterial: 'Fiberglass Batt',
      serviceCavityType: '2x4 R12', interiorLayerMaterial: 'XPS', interiorLayerThickness: '1"',
    }
    const r = wallToLayers(wall, builtIn)
    expect(r.layers.find((l) => l.slot === 'interiorLayer').lookup).toEqual({ section: 'interior_layer', key: 'XPS|1"' })
  })

  it('a service wall with PIC as its interior layer is costed as Polyiso', () => {
    const svc = (material) => ({
      wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
      cavityType: '2x6 R20', hasServiceWall: true, serviceSpacing: '16"', serviceCavityMaterial: 'Fiberglass Batt',
      serviceCavityType: '2x4 R12', interiorLayerMaterial: material, interiorLayerThickness: '1"',
    })
    const layer = (r) => r.layers.find((l) => l.slot === 'interiorLayer')
    const pic = wallToLayers(svc('PIC'), builtIn)
    expect(pic.status).toBe('ok')
    expect(layer(pic).lookup).toEqual({ section: 'interior_layer', key: 'PIC|1"' })
    const picItem = layersToItems(pic.layers, builtIn)
    const polyItem = layersToItems(wallToLayers(svc('Polyiso'), builtIn).layers, builtIn)
    expect(picItem.status).toBe('ok')
    expect(layer(picItem).item).toEqual(layer(polyItem).item)
  })

  const svcBase = {
    wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
    cavityType: '2x6 R20', hasServiceWall: true, serviceSpacing: '16"', serviceCavityMaterial: 'Fiberglass Batt',
    serviceCavityType: '2x4 R12', interiorLayerMaterial: 'osb_11',
  }

  it('on a service wall, continuous insulation fields are never read or validated', () => {
    for (const extra of [{ contInsType: 'XPS' }, { contInsType: 'XPS', contInsThickness: '9"' }]) {
      const r = wallToLayers({ ...svcBase, ...extra }, builtIn)
      expect(r.status).toBe('ok')
      expect(slots(r)).not.toContain('continuousInsulation')
      expect(slots(r)).not.toContain('strapping')
    }
  })

  it('on a double stud, continuous insulation fields are never validated', () => {
    expect(wallToLayers(ds('2x10', { contInsType: 'XPS' }), builtIn).status).toBe('ok')
  })

  it('a service wall with no interior layer material is finished and has no interiorLayer', () => {
    for (const interiorLayerMaterial of [undefined, null, '']) {
      const r = wallToLayers({ ...svcBase, interiorLayerMaterial }, builtIn)
      expect(r.status).toBe('ok')
      expect(slots(r)).toEqual(['cladding', 'sheathing', 'framing', 'cavityInsulation', 'vapourBarrier',
        'serviceFraming', 'serviceCavityInsulation', 'interiorFinish'])
    }
  })

  it('a rigid interior layer with a missing or unknown thickness, or an unknown material, is not finished', () => {
    expect(wallToLayers({ ...svcBase, interiorLayerMaterial: 'XPS' }, builtIn).reason).toBe('wall not finished')
    expect(wallToLayers({ ...svcBase, interiorLayerMaterial: 'XPS', interiorLayerThickness: '9"' }, builtIn).reason)
      .toBe('wall not finished')
    expect(wallToLayers({ ...svcBase, interiorLayerMaterial: 'cork', interiorLayerThickness: '1"' }, builtIn).reason)
      .toBe('wall not finished')
  })

  it('steel with 2 in XPS has strapping and poly', () => {
    const wall = {
      wallType: 'steel', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
      cavityType: '2x6 R22', contInsType: 'XPS', contInsThickness: '2"',
    }
    const r = wallToLayers(wall, builtIn)
    expect(slots(r)).toEqual(['cladding', 'strapping', 'continuousInsulation', 'sheathing', 'framing',
      'cavityInsulation', 'vapourBarrier', 'interiorFinish'])
    expect(r.layers.find((l) => l.slot === 'sheathing').addedBy).toBe('wall builder default')
  })

  it('ICF has exactly three layers and neither poly nor strapping', () => {
    const r = wallToLayers({ wallType: 'icf', icfFormThickness: '3-1/8"' }, builtIn)
    expect(slots(r)).toEqual(['cladding', 'icfForm', 'interiorFinish'])
    expect(r.layers.find((l) => l.slot === 'icfForm').lookup).toEqual({ section: 'icf_form', key: '3-1/8"' })
  })

  it('an unfinished wall is notCosted', () => {
    expect(wallToLayers({ wallType: 'wood', studSpacing: '16"' }, builtIn))
      .toEqual({ status: 'notCosted', reason: 'wall not finished' })
    expect(wallToLayers({}, builtIn).reason).toBe('wall not finished')
    expect(wallToLayers({ ...worked, contInsThickness: undefined }, builtIn).status).toBe('notCosted')
    expect(wallToLayers({ wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
      cavityType: '2x6 R24', hasServiceWall: true, serviceSpacing: '16"' }, builtIn).status).toBe('notCosted')
  })

  it("contInsThickness 'None' means no continuous insulation", () => {
    const r = wallToLayers({ ...worked, contInsThickness: 'None' }, builtIn)
    expect(r.status).toBe('ok')
    expect(slots(r)).not.toContain('continuousInsulation')
  })

  it('PIC keeps its own key', () => {
    const r = wallToLayers({ ...worked, contInsType: 'PIC' }, builtIn)
    expect(r.layers.find((l) => l.slot === 'continuousInsulation').lookup).toEqual({ section: 'continuous_insulation', key: 'PIC|2"' })
  })

  it('a blown single-stud cavity carries the stud depth', () => {
    const r = wallToLayers({ wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Dense Pack Cellulose', cavityType: '2x6' }, builtIn)
    expect(r.layers.find((l) => l.slot === 'cavityInsulation').depthIn).toBeCloseTo(140 / 25.4, 6)
    expect(wallToLayers(worked, builtIn).layers.find((l) => l.slot === 'cavityInsulation').depthIn).toBeUndefined()
  })

  it('assumed true marks pick layers as assumed wall and leaves defaults and rules alone', () => {
    const r = wallToLayers({ ...worked, sheathingId: undefined }, builtIn, { assumed: true })
    const by = Object.fromEntries(r.layers.map((l) => [l.slot, l.addedBy]))
    expect(by.framing).toBe('assumed wall')
    expect(by.sheathing).toBe('wall builder default')
    expect(by.vapourBarrier).toBe('rule:vapour_barrier')
    expect(by.strapping).toBe('rule:strapping')
    expect(by.interiorFinish).toBe('wall builder default')
    expect(wallToLayers(worked, builtIn).layers[0].addedBy).toBe('pick')
    expect(r.layers.every((l) => l.description.length > 0)).toBe(true)
  })

  it('the two rule layers are described by the rules in the YAML', () => {
    const r = wallToLayers(worked, builtIn)
    const by = (slot) => r.layers.find((l) => l.slot === slot).description
    expect(by('vapourBarrier')).toBe(builtIn.layerRules.vapour_barrier.description)
    expect(by('strapping')).toBe(builtIn.layerRules.strapping.description)
    expect(by('vapourBarrier')).toBe('6 mil poly')
    expect(by('strapping')).toBe('1x3 strapping')
  })

  it('a rule that applies but adds a layer the tool has no place for throws, naming the rule', () => {
    const extended = {
      ...builtIn,
      layerRules: {
        ...builtIn.layerRules,
        air_barrier: { adds: 'airBarrier', description: 'air barrier', applies_to: ['wood'], when: 'always' },
      },
    }
    expect(() => wallToLayers(worked, extended)).toThrow(/air_barrier/)
  })
})
