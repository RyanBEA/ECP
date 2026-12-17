// @vitest-environment node
// Every option the wall builder offers must produce a costed wall. Option lists are read from the
// generated JSON the wall builder reads, never typed here.
import { describe, it, expect } from 'vitest'
import { costHouse } from './index.js'
import wallData from '../data/generated/wall-data.json'
import doubleStudData from '../data/generated/double-stud-data.json'
import continuousIns from '../data/generated/continuous-ins.json'
import boundaryOptions from '../data/generated/boundary-options.json'
import icfData from '../data/generated/icf-data.json'
import assumedWalls from '../data/generated/cost/assumed-walls.json'
import houseDefaults from '../data/generated/cost/house-defaults.json'
import { categories } from '../data/ecpData.js'

const houseDetails = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const cost = (wall, baselineId = 'typicalTier2') =>
  costHouse({ houseDetails, designPicks: { aboveGroundWalls: { kind: 'built', wall } }, baselineId })

const boundary = (wallType) => {
  const out = {}
  const sheathing = boundaryOptions.sheathing.defaults?.[wallType]
  const cladding = boundaryOptions.cladding.defaults?.[wallType]
  if (sheathing) out.sheathingId = sheathing
  if (cladding) out.claddingId = cladding
  return out
}

const singleWood = { wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt', cavityType: '2x6 R20', ...boundary('wood') }
const doubleStud = {
  wallType: 'wood', assemblyType: 'doubleStud', studSpacing: '16"', outerStud: '2x4', innerStud: '2x4',
  plate: '2x10', doubleStudMaterial: 'Loose Fill Cellulose', ...boundary('wood'),
}
const steel = { wallType: 'steel', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt', cavityType: '2x6 R20', ...boundary('steel') }
const icf = { wallType: 'icf', icfFormThickness: '2-1/2"', ...boundary('icf') }
const service = {
  hasServiceWall: true, serviceSpacing: '16"', serviceCavityMaterial: 'Fiberglass Batt',
  serviceCavityType: '2x4 R12', interiorLayerMaterial: 'osb_11',
}

const withInch = (n) => `${n}"`
const cavities = (wallType) => {
  const out = []
  for (const [spacing, sd] of Object.entries(wallData[wallType].spacings)) {
    for (const [material, types] of Object.entries(sd.materials)) {
      for (const type of Object.keys(types)) out.push({ studSpacing: withInch(spacing), cavityMaterial: material, cavityType: type })
    }
  }
  return out
}
const spacings = (wallType) => Object.keys(wallData[wallType].spacings).map((s) => ({ studSpacing: withInch(s) }))
const contIns = () => Object.entries(continuousIns).flatMap(([type, d]) =>
  Object.keys(d.thicknesses).map((thickness) => ({ contInsType: type, contInsThickness: thickness })))
const boundaryVariants = (wallType) => {
  const out = []
  for (const group of ['sheathing', 'cladding']) {
    const g = boundaryOptions[group]
    if (!g.applies_to.includes(wallType)) continue
    for (const o of g.options) out.push({ [`${group}Id`]: o.id })
  }
  return out
}
const doubleStuds = () => Object.entries(doubleStudData).flatMap(([spacing, entries]) =>
  Object.values(entries).map((e) => ({
    studSpacing: withInch(spacing), outerStud: e.outerStud, innerStud: e.innerStud, plate: e.plate, doubleStudMaterial: e.material,
  })))
const serviceCavities = () => cavities('wood').map((c) => ({
  serviceSpacing: c.studSpacing, serviceCavityMaterial: c.cavityMaterial, serviceCavityType: c.cavityType,
}))
const interiorLayers = () => [
  { interiorLayerMaterial: undefined },
  ...boundaryOptions.sheathing.options.map((o) => ({ interiorLayerMaterial: o.id })),
  ...contIns().map((c) => ({ interiorLayerMaterial: c.contInsType, interiorLayerThickness: c.contInsThickness })),
]

// Costs every variant of a base wall; returns the walls that did not come out costed with a difference.
async function failures(base, variants) {
  const failed = []
  for (const v of variants) {
    const wall = { ...base, ...v }
    try {
      const r = await cost(wall)
      const status = r.houses.design.aboveGroundWalls.status
      if (status !== 'costed' || r.differences.aboveGroundWalls == null) {
        failed.push(`${JSON.stringify(wall)} -> ${status}${r.houses.design.aboveGroundWalls.reason ? `: ${r.houses.design.aboveGroundWalls.reason}` : ''}`)
      }
    } catch (e) {
      failed.push(`${JSON.stringify(wall)} -> threw ${e.message}`)
    }
  }
  return failed
}

// One test per group: all variants run, every failing wall is named in the message.
function group(name, base, variantsOf) {
  it(name, async () => {
    const variants = variantsOf()
    expect(variants.length).toBeGreaterThan(0)
    const failed = await failures(base, variants)
    expect(failed, `${failed.length} of ${variants.length} walls not costed:\n${failed.join('\n')}`).toEqual([])
  })
}

describe('single wood wall', () => {
  group('every spacing, cavity material and cavity type', singleWood, () => cavities('wood'))
  group('every continuous insulation type and thickness', singleWood, contIns)
  group('every sheathing and cladding option', singleWood, () => boundaryVariants('wood'))
})

describe('double stud wall', () => {
  group('every spacing, stud pair, plate and fill material', doubleStud, doubleStuds)
  group('every sheathing and cladding option', doubleStud, () => boundaryVariants('wood'))
})

describe('steel wall', () => {
  group('every spacing, cavity material and cavity type', steel, () => cavities('steel'))
  group('every spacing', steel, () => spacings('steel'))
  group('every continuous insulation type and thickness', steel, contIns)
  group('every sheathing and cladding option', steel, () => boundaryVariants('steel'))
})

describe('ICF wall', () => {
  group('every form', icf, () => icfData.forms.map((f) => ({ icfFormThickness: f.label })))
  group('every cladding option', icf, () => boundaryVariants('icf'))
})

describe('single wood wall with a service wall', () => {
  const base = { ...singleWood, ...service }
  group('every service cavity', base, serviceCavities)
  group('every interior layer', base, interiorLayers)
  group('every primary spacing, cavity material and cavity type', base, () => cavities('wood'))
})

describe('double stud wall with a service wall', () => {
  const base = { ...doubleStud, ...service }
  group('every service cavity', base, serviceCavities)
  group('every interior layer', base, interiorLayers)
  group('every primary spacing, stud pair, plate and fill material', base, doubleStuds)
})

describe('assumed walls', () => {
  const levels = assumedWalls.map((w) => w.rsiLevel)
  it('covers twelve levels', () => expect(levels).toHaveLength(12))
  it.each(['typicalTier2', 'codeMinimum'])('every level is costed against %s', async (baselineId) => {
    const failed = []
    for (const rsi of levels) {
      const r = await costHouse({ houseDetails, designPicks: { aboveGroundWalls: { kind: 'rsiLevel', rsi } }, baselineId })
      if (r.houses.design.aboveGroundWalls.status !== 'costed' || r.differences.aboveGroundWalls == null) failed.push(`RSI ${rsi}`)
    }
    expect(failed, failed.join('\n')).toEqual([])
  })
})

// Every option of every card the Points tab offers (read from the data the Points tab reads), and the
// water heater the baselines assume, costed for every stored house on every foundation it can have.
describe('every option of every card, for every stored house and foundation', () => {
  const optionsOf = (id) => categories.find((c) => c.id === id).options
  const picks = {
    aboveGroundWalls: optionsOf('aboveGroundWalls').map((o) => ({ kind: 'rsiLevel', rsi: o.value })),
    belowGradeWalls: optionsOf('belowGradeWalls').map((o) => ({ rsi: o.value })),
    windowsDoors: optionsOf('windowsDoors').map((o) => ({ u: o.value })),
    airtightness: [{ ach: null }, ...optionsOf('airTightness').map((o) => ({ ach: o.value }))],
    ventilation: optionsOf('hrv').map((o) => ({ sre: o.value })),
    waterHeating: [
      { type: 'electricTank' },
      ...optionsOf('dhwElectric').map((o) => ({ type: `dhwElectric|${o.value}` })),
      ...optionsOf('dhwGas').map((o) => ({ type: `dhwGas|${o.value}` })),
    ],
  }
  const houses = Object.keys(houseDefaults.houses).flatMap((id) => {
    if (id === 'miniHome') return [{ houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace' }]
    const [houseType, storeys, sizeBand] = id.split('.')
    return ['basement', 'crawlSpace', 'slab'].map((foundation) => ({ houseType, storeys: Number(storeys), sizeBand, foundation }))
  })

  it('covers every card and every stored house', () => {
    expect(Object.keys(picks)).toHaveLength(6)
    for (const list of Object.values(picks)) expect(list.length).toBeGreaterThan(0)
    expect(houses).toHaveLength(12 * 3 + 1)
  })

  it.each(['typicalTier2', 'codeMinimum'])('none is not costed; only below-grade walls on a slab or crawl space are not applicable (against %s)', async (baselineId) => {
    const failed = []
    let runs = 0
    for (const house of houses) {
      const houseDetails = { ...house, windowsBand: 'typical' }
      for (const [category, list] of Object.entries(picks)) {
        for (const pick of list) {
          runs++
          const r = await costHouse({ houseDetails, designPicks: { [category]: pick }, baselineId })
          for (const side of ['design', 'baseline']) {
            for (const [id, h] of Object.entries(r.houses[side])) {
              const allowed = id === 'belowGradeWalls' && h.status === 'notApplicable' && house.foundation !== 'basement'
              if (h.status !== 'costed' && !allowed) {
                failed.push(`${house.houseType}.${house.storeys}.${house.sizeBand} on ${house.foundation}, ${category} ${JSON.stringify(pick)}: ${side} ${id} ${h.status} ${h.reason ?? ''}`)
              }
              if (id === 'belowGradeWalls' && house.foundation === 'basement' && h.status !== 'costed') failed.push(`basement below-grade wall ${h.status}`)
            }
          }
        }
      }
    }
    expect(runs).toBeGreaterThan(1000)
    expect(failed, `${failed.length} not costed:\n${failed.slice(0, 20).join('\n')}`).toEqual([])
  }, 300000)
})
