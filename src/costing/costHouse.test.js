// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import { costHouse, InvalidHouseDetailsError } from './index.js'
import { costResolvedHouse } from './engine.js'
import { getUnitCosts } from '../costSystem/index.js'

const FIXTURE = new URL('./records/worked-example.record.json', import.meta.url)
// Piece 1's worked house as a resolved house: 33 x 30 ft, two storeys of 9 ft, glazing 0.17, two rim joists
// 1 ft high, on a basement.
const resolved = {
  houseType: 'singleDetached',
  house: {
    id: 'worked', frontageFt: 33, depthFt: 30, storeyHeightFt: 9, rimJoistHeightFt: 1, basementWallHeightFt: 8,
    partyWalls: 0, exteriorDoors: 2, bedrooms: 3, tankSizeGal: 50, floorAreaSqFt: 1980,
  },
  windowsFraction: 0.17, foundation: 'basement', rimJoistCount: 2,
}
// One request per category per house, for the other five cards (every house on its baseline's pick, so the
// same for any wall picked). Typical Tier 2 is untested, so airtightness asks nothing.
const OTHER_REQUESTS = [
  ['belowGradeWalls', 'design'], ['belowGradeWalls', 'baseline'], ['windowsDoors', 'design'], ['windowsDoors', 'baseline'],
  ['ventilation', 'design'], ['ventilation', 'baseline'], ['waterHeating', 'design'], ['waterHeating', 'baseline'],
]
const choices = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const design = {
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
}
const built = (wall) => ({ aboveGroundWalls: { kind: 'built', wall } })
const rsi = (level) => ({ aboveGroundWalls: { kind: 'rsiLevel', rsi: level } })
const run = (designPicks, baselineId = 'typicalTier2') => costResolvedHouse(resolved, { designPicks, baselineId })
const layerOf = (house, slot, instance = 1) =>
  house.aboveGroundWalls.layers.find((l) => l.slot === slot && l.instance === instance)

describe('the worked example', () => {
  it('has the figures worked by hand in the methodology', async () => {
    const r = await run(built(design))
    expect(r.quantities.opaqueWallAreaSqFt.value).toBeCloseTo(2134.44, 6)
    expect(r.houses.design.aboveGroundWalls.cost.value).toBeCloseTo(33083.82, 2)
    expect(r.houses.baseline.aboveGroundWalls.cost.value).toBeCloseTo(28281.33, 2)
    expect(r.differences.aboveGroundWalls.exact.value).toBeCloseTo(4802.49, 2)
    expect(r.differences.aboveGroundWalls.display.value).toBe(5000)
    expect(r.differences.house.exact.value).toBeCloseTo(4802.49, 2)
    expect(r.differences.house.display.value).toBe(5000)
  })

  it('matches the saved record, after a JSON round trip', async () => {
    const r = await run(built(design))
    expect(JSON.parse(JSON.stringify(r))).toEqual(JSON.parse(fs.readFileSync(FIXTURE, 'utf8')))
  })
})

describe('a wall picked by RSI level only', () => {
  it('3.96 against typical Tier 2 is the same wall: difference exactly 0', async () => {
    const r = await run(rsi(3.96))
    expect(r.differences.aboveGroundWalls.exact.value).toBe(0)
    expect(r.houses.design.aboveGroundWalls.assumedWall.rsiLevel).toBe(3.96)
    // The row of assumed-walls.yaml (a list) for RSI 3.96.
    expect(r.houses.design.aboveGroundWalls.assumedWall.from).toBe('data/cost/assumed-walls.yaml#[4]')
    expect(r.houses.baseline.aboveGroundWalls.assumedWall).toBe(false)
  })

  it('4.73 against code minimum: both houses are assumed walls', async () => {
    const r = await run(rsi(4.73), 'codeMinimum')
    expect(r.houses.design.aboveGroundWalls.assumedWall.rsiLevel).toBe(4.73)
    expect(r.houses.baseline.aboveGroundWalls.assumedWall.rsiLevel).toBe(2.97)
    expect(r.differences.aboveGroundWalls.exact.value).toBeGreaterThan(0)
  })
})

describe('an unpicked card', () => {
  for (const [label, picks] of [['null', { aboveGroundWalls: null }], ['undefined', { aboveGroundWalls: undefined }],
    ['missing', {}], ['designPicks omitted', undefined]]) {
    it(`${label} takes the baseline's pick: difference 0`, async () => {
      const r = await run(picks)
      expect(r.differences.aboveGroundWalls.exact.value).toBe(0)
      expect(r.differences.house.exact.value).toBe(0)
      expect(r.houses.design.aboveGroundWalls.pickFrom).toBe('baseline')
      expect(r.houses.baseline.aboveGroundWalls.pickFrom).toBe('baseline')
    })
  }
})

describe('every wall type is costed', () => {
  const singleNoCi = { ...design }
  delete singleNoCi.contInsType
  delete singleNoCi.contInsThickness
  const walls = {
    'double stud': {
      wallType: 'wood', assemblyType: 'doubleStud', studSpacing: '16"', outerStud: '2x4', innerStud: '2x4',
      plate: '2x10', doubleStudMaterial: 'Loose Fill Cellulose', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
    },
    'single stud with a service wall': {
      ...singleNoCi, hasServiceWall: true, serviceSpacing: '16"', serviceCavityMaterial: 'Fiberglass Batt',
      serviceCavityType: '2x4 R12', interiorLayerMaterial: 'osb_11',
    },
    steel: {
      wallType: 'steel', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt', cavityType: '2x6 R20',
      sheathingId: 'gypsum_12_7', claddingId: 'metal_siding',
    },
    icf: { wallType: 'icf', icfFormThickness: '2-1/2"', claddingId: 'vinyl_siding' },
  }
  for (const [label, wall] of Object.entries(walls)) {
    it(label, async () => {
      const r = await run(built(wall))
      expect(r.houses.design.aboveGroundWalls.status).toBe('costed')
      expect(r.differences.aboveGroundWalls).not.toBeNull()
    })
  }
})

describe('something close', () => {
  it('2.5 in XPS is drawn from the 2in_plus band', async () => {
    const r = await run(built({ ...design, contInsThickness: '2-1/2"' }))
    const ci = layerOf(r.houses.design, 'continuousInsulation')
    expect(ci.drawnFrom.value.target_match).toBe('context_band')
    expect(ci.drawnFrom.value.band).toBe('2in_plus')
  })

  it('3 in polyiso asks for its own item, an exact match', async () => {
    const three = await run(built({ ...design, contInsType: 'Polyiso', contInsThickness: '3"' }))
    const layer3 = layerOf(three.houses.design, 'continuousInsulation')
    expect(layer3.match.value).toBe('exact')
    expect(layer3.item.value.itemId).toBe('wall.continuous_insulation.isocyanurate_3in')
  })
})

describe('an unfinished design wall', () => {
  it('is not costed, sends nothing for that house, and leaves the baseline costed', async () => {
    const r = await run(built({ wallType: 'wood' }))
    const d = r.houses.design.aboveGroundWalls
    expect(d.status).toBe('notCosted')
    expect(d.reason).toBe('wall not finished')
    expect(d.layers).toBeUndefined()
    expect(d.wallType).toBeNull()
    expect(d.hasServiceWall).toBeNull()
    expect(r.houses.baseline.aboveGroundWalls.status).toBe('costed')
    expect(r.requests.map((q) => [q.category, q.house])).toEqual([['aboveGroundWalls', 'baseline'], ...OTHER_REQUESTS])
    expect(r.differences.aboveGroundWalls).toBeNull()
    expect(r.differences.house.exact.value).toBe(0)
  })
})

describe('input that cannot be used', () => {
  it('missing houseDetails rejects with InvalidHouseDetailsError', async () => {
    const missing = costHouse({ designPicks: built(design), baselineId: 'typicalTier2' })
    await expect(missing).rejects.toThrow(InvalidHouseDetailsError)
    await expect(missing).rejects.toThrow(/houseDetails must be an object/)
  })
  it('an unknown baseline id rejects, naming the valid ids', async () => {
    await expect(run(built(design), 'typical')).rejects.toThrow(/codeMinimum, typicalTier2/)
  })
  it('an RSI level with no assumed wall rejects, naming the valid levels', async () => {
    await expect(run(rsi(4.0))).rejects.toThrow(/valid levels: 2\.97/)
  })
  it('an unknown pick kind rejects', async () => {
    await expect(run({ aboveGroundWalls: { kind: 'cheapest' } })).rejects.toThrow(/kind/)
  })
  it('a bad house detail rejects', async () => {
    const bad = costHouse({ houseDetails: { ...choices, storeys: 0 }, designPicks: built(design), baselineId: 'typicalTier2' })
    await expect(bad).rejects.toThrow(InvalidHouseDetailsError)
    await expect(bad).rejects.toThrow(/storeys/)
  })
})

describe('the same item twice (double stud)', () => {
  const wall = {
    wallType: 'wood', assemblyType: 'doubleStud', studSpacing: '16"', outerStud: '2x4', innerStud: '2x4',
    plate: '2x10', doubleStudMaterial: 'Loose Fill Cellulose', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
  }

  it('asks for the framing item twice and three fills at their own depths', async () => {
    const r = await run(built(wall))
    const targets = r.requests[0].request.targets
    const framingId = layerOf(r.houses.design, 'framing').item.value.itemId
    expect(targets.filter((t) => t.target_id === framingId)).toHaveLength(2)
    const depths = targets.filter((t) => t.context).map((t) => t.context.installed_depth_in)
    expect(depths).toHaveLength(3)
    expect(depths[0]).toBeCloseTo(3.5, 2)
    expect(depths[1]).toBeCloseTo(2.2441, 3)
    expect(depths[2]).toBeCloseTo(3.5, 2)
  })

  it('the wall cost is the sum of its layers', async () => {
    const r = await run(built(wall))
    const a = r.houses.design.aboveGroundWalls
    expect(a.cost.value).toBeCloseTo(a.layers.reduce((s, l) => s + l.cost.value, 0), 2)
  })

  it('the difference has every layer of both houses in exactly one row, adding up to the whole', async () => {
    const r = await run(built(wall))
    const keys = (h) => r.houses[h].aboveGroundWalls.layers.map((l) => `${l.slot}|${l.instance}`)
    const all = [...new Set([...keys('design'), ...keys('baseline')])]
    const rows = r.differences.aboveGroundWalls.madeOf
    expect(rows.map((m) => `${m.slot}|${m.instance}`).sort()).toEqual(all.sort())
    expect(rows.reduce((s, m) => s + m.difference.value, 0)).toBeCloseTo(r.differences.aboveGroundWalls.exact.value, 2)
  })
})

describe('the record', () => {
  const KINDS = ['user', 'sent', 'returned', 'calculated', 'builtIn']
  // The picks a caller gave (and the baseline's, which have the same shape) carry a `kind` of their own.
  const PICKS = ['inputs.designPicks.value', 'inputs.baseline.picks.value']
  const walk = (node, visit, path = '') => {
    if (node && typeof node === 'object' && !PICKS.includes(path)) {
      visit(node)
      for (const [k, v] of Object.entries(node)) walk(v, visit, path ? `${path}.${k}` : k)
    }
  }

  it('every object with a kind has one of the five kinds; calculated ones name formula and operands; built-in ones a real file', async () => {
    const r = await run(built(design))
    let count = 0
    walk(r, (o) => {
      if (!('kind' in o)) return
      count += 1
      expect(KINDS).toContain(o.kind)
      if (o.kind === 'calculated') {
        expect(o.formula).toMatch(/^M(1|2|3|4|5|6|7|8|9)$/)
        expect(Array.isArray(o.of)).toBe(true)
      }
      if (o.kind === 'builtIn') {
        const file = /^data\/cost\/([a-z-]+)\.yaml#.+/.exec(o.from)
        expect(file, `from: ${o.from}`).not.toBeNull()
        expect(fs.existsSync(new URL(`../../data/cost/${file[1]}.yaml`, import.meta.url))).toBe(true)
      }
    })
    expect(count).toBeGreaterThan(50)
  })

  it('holds no undefined values, so JSON is stable', async () => {
    const r = await run(built(design))
    walk(r, (o) => { for (const v of Object.values(o)) expect(v).not.toBeUndefined() })
  })

  it('requests hold exactly what the client returned, and no quantity', async () => {
    const r = await run(built(design))
    expect(r.requests.map((q) => [q.category, q.house])).toEqual([['aboveGroundWalls', 'design'], ['aboveGroundWalls', 'baseline'], ...OTHER_REQUESTS])
    for (const q of r.requests) {
      if (q.category === 'aboveGroundWalls') {
        const items = r.houses[q.house].aboveGroundWalls.layers.map((l) => ({ itemId: l.item.value.itemId, takeoffUnit: 'per_sqft_wall', context: l.item.value.context }))
        const again = await getUnitCosts(items)
        expect(q.request).toEqual(again.request)
        expect(q.response).toEqual(again.response)
      }
      expect(Object.keys(q.request).sort()).toEqual(['construction_context', 'region', 'targets', 'year'])
      for (const t of q.request.targets) {
        expect(Object.keys(t).every((k) => ['target_id', 'takeoff_unit', 'context'].includes(k))).toBe(true)
      }
      expect(JSON.stringify(q.request)).not.toMatch(/2134|opaque|area/i)
    }
  })

  it('two runs give identical records and identical JSON', async () => {
    const a = await run(built(design))
    const b = await run(built(design))
    expect(a).toEqual(b)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })

  it('records the inputs, with the baseline picks named from their file', async () => {
    const r = await run(built(design))
    expect(r.schemaVersion).toBe(1)
    expect(Object.keys(r)).toEqual(['schemaVersion', 'inputs', 'quantities', 'houses', 'requests', 'differences', 'settings', 'display'])
    expect(r.inputs.baseline.id).toEqual({ value: 'typicalTier2', unit: null, kind: 'user' })
    expect(r.inputs.baseline.picks.from).toBe('data/cost/baselines.yaml#typicalTier2')
    expect(r.inputs.designPicks.kind).toBe('user')
    expect(r.settings.roundingUnitDollars).toMatchObject({ value: 500, kind: 'builtIn', from: 'data/cost/settings.yaml#rounding_unit_dollars' })
  })
})
