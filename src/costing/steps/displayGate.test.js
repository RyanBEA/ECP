// @vitest-environment node
// The gate's findings against section 7, as tests of the record's display section: screen order, names,
// per-unit figures to the cent, own-price marks, sign words and assumed walls.
import { describe, it, expect } from 'vitest'
import { costResolvedHouse } from '../engine.js'

const worked = {
  houseType: 'singleDetached',
  house: {
    id: 'worked', frontageFt: 33, depthFt: 30, storeyHeightFt: 9, rimJoistHeightFt: 1, basementWallHeightFt: 8,
    partyWalls: 0, exteriorDoors: 2, bedrooms: 3, tankSizeGal: 50, floorAreaSqFt: 1980,
  },
  windowsFraction: 0.17, foundation: 'basement', rimJoistCount: 2,
}
const run = (designPicks, extra = {}) => costResolvedHouse(worked, { baselineId: 'typicalTier2', designPicks, ...extra })
const wood = (extra) => ({
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding', ...extra,
})
const ALL = {
  aboveGroundWalls: { kind: 'built', wall: wood() }, belowGradeWalls: { rsi: 3.9 }, windowsDoors: { u: 1.22 },
  airtightness: { ach: 1.5 }, ventilation: { sre: 75 }, waterHeating: { type: 'dhwGas|0.92' },
}
const isCents = (v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6

describe('finding 1: categories in screen order, with a rank', () => {
  it('picked costed largest first, then not picked, then not costed, heated volume last', async () => {
    const r = await run({ ...ALL, belowGradeWalls: null, ventilation: null })
    const c = r.display.categories
    expect(c.map((x) => x.rank)).toEqual(c.map((_, i) => i + 1))
    const group = (x) => (x.id === 'heatedVolume' ? 3 : x.status !== 'costed' ? 2 : x.picked ? 0 : 1)
    expect(c.map(group)).toEqual([...c.map(group)].sort())
    const picked = c.filter((x) => group(x) === 0)
    for (let i = 1; i < picked.length; i++) expect(Math.abs(picked[i - 1].figure.value)).toBeGreaterThanOrEqual(Math.abs(picked[i].figure.value))
    expect(c.at(-1).id).toBe('heatedVolume')
    expect(c.filter((x) => group(x) === 1).map((x) => x.id)).toEqual(['belowGradeWalls', 'ventilation'])
  })

  it('a tie on the shown figure goes to the larger exact difference, then category order', async () => {
    const r = await run(ALL)
    const picked = r.display.categories.filter((x) => x.picked && x.status === 'costed')
    for (let i = 1; i < picked.length; i++) {
      const [a, b] = [picked[i - 1], picked[i]]
      if (a.figure.value === b.figure.value) {
        expect(Math.abs(r.differences[a.id].exact.value)).toBeGreaterThanOrEqual(Math.abs(r.differences[b.id].exact.value))
      }
    }
  })

  it('a decrease sorts by its size, not its sign', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'rsiLevel', rsi: 2.97 }, windowsDoors: { u: 1.22 } })
    const c = r.display.categories.filter((x) => x.picked)
    expect(Math.abs(c[0].figure.value)).toBeGreaterThanOrEqual(Math.abs(c[1].figure.value))
  })
})

describe('finding 2: category names from the built-in words', () => {
  it('every entry and every opened category has a name', async () => {
    const r = await run(ALL)
    const names = Object.fromEntries(r.display.categories.map((c) => [c.id, c.name.value]))
    expect(names).toEqual({
      aboveGroundWalls: 'Above-ground walls', belowGradeWalls: 'Below-grade walls', windowsDoors: 'Windows and doors',
      airtightness: 'Airtightness', ventilation: 'Ventilation', waterHeating: 'Water heating', heatedVolume: 'Heated volume',
    })
    expect(r.display.categories[0].name).toMatchObject({ kind: 'builtIn' })
    for (const [id, d] of Object.entries(r.display.detail)) expect(d.name.value).toBe(names[id])
  })
})

describe('finding 4: per-unit figures to the cent, pairs adding to the total', () => {
  it('every per-unit figure in display is a whole number of cents and each pair adds to its total', async () => {
    const r = await run(ALL)
    let pairs = 0
    for (const d of Object.values(r.display.detail)) {
      for (const p of d.prices) {
        for (const v of [p.used, p.returned, p.material, p.labour, p.total]) if (v) expect(isCents(v.value), p.key).toBe(true)
        expect(p.total.value).toBe(p.used.value)
        if (p.material) { pairs++; expect(p.material.value + p.labour.value, p.key).toBeCloseTo(p.total.value, 9) }
        for (const x of [p.perInch?.used, p.perInch?.material, p.perInch?.labour]) if (x) expect(isCents(x.value), p.key).toBe(true)
      }
      for (const row of d.madeOf.rows) expect(isCents(row.unitDifference.value)).toBe(true)
    }
    expect(pairs).toBeGreaterThan(5)
  })

  it('strapping, 0.475 and 0.475 raw, shows 0.48 and 0.47 adding to 0.95', async () => {
    const r = await run(ALL)
    const strapping = r.display.detail.aboveGroundWalls.prices.find((p) => p.slot === 'strapping')
    expect(strapping.total.value).toBe(0.95)
    expect(strapping.material.value + strapping.labour.value).toBeCloseTo(0.95, 9)
    expect([strapping.material.value, strapping.labour.value].sort()).toEqual([0.47, 0.48])
  })

  it('the record keeps the raw values outside display', async () => {
    const r = await run(ALL)
    const line = r.houses.design.aboveGroundWalls.layers.find((l) => l.slot === 'strapping')
    expect(line.unitCost.split.material.value).toBeCloseTo(0.475, 12)
  })
})

describe('finding 5: own-price marks on rows and totals', () => {
  it('rows say which side is priced from the builder\'s numbers, with keys into prices', async () => {
    const base = await run({ windowsDoors: { u: 1.22 } })
    const win = base.houses.design.windowsDoors.items[0]
    const r = await run({ windowsDoors: { u: 1.22 } }, {
      ownPrices: [{ option: win.from.value, context: win.item.value.context, material: 30, labour: 8, unit: '$/sqft', typedOn: '2026-12-17' }],
    })
    const d = r.display.detail.windowsDoors
    const row = d.madeOf.rows.find((x) => x.slot === 'windows')
    expect(row.ownPrice).toEqual({ design: true, baseline: false })
    expect(d.prices.map((p) => p.key)).toContain(row.keys.design)
    expect(d.prices.find((p) => p.key === row.keys.design).own).toBeDefined()
    expect(d.prices.map((p) => p.key)).toContain(row.keys.baseline)
    expect(d.totals.ownPrice).toEqual({ design: true, baseline: false })
    const other = d.madeOf.rows.find((x) => x.slot === 'doors')
    if (other) expect(other.ownPrice).toEqual({ design: false, baseline: false })
  })

  it('without own prices nothing is marked', async () => {
    const r = await run(ALL)
    for (const d of Object.values(r.display.detail)) {
      expect(d.totals.ownPrice).toEqual({ design: false, baseline: false })
      for (const row of d.madeOf.rows) expect(row.ownPrice).toEqual({ design: false, baseline: false })
    }
  })
})

describe('finding 7: sign words on every signed figure', () => {
  it('category figures, made-of rows and opened-category differences carry more, less or the same', async () => {
    const r = await run({ ...ALL, windowsDoors: null, aboveGroundWalls: { kind: 'rsiLevel', rsi: 2.97 } })
    const word = (v) => (v > 0 ? 'more' : v < 0 ? 'less' : 'same')
    for (const c of r.display.categories.filter((x) => x.figure)) {
      expect(c.sign).toBe(word(c.figure.value))
      expect(c.signWord.value).toBe({ more: 'more', less: 'less', same: 'the same' }[c.sign])
      expect(c.signWord.from).toBe(`data/cost/display-words.yaml#sign_words.${c.sign}`)
    }
    expect(r.display.categories.find((c) => c.id === 'aboveGroundWalls').sign).toBe('less')
    for (const d of Object.values(r.display.detail)) {
      expect(d.totals.sign).toBe(word(d.totals.difference.value))
      for (const row of d.madeOf.rows) expect(row.sign).toBe(word(row.difference.value))
    }
  })
})

describe('finding 8: an RSI pick says which wall it was costed as', () => {
  it('an above-ground RSI level names the assumed wall, from the built-in words', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'rsiLevel', rsi: 3.96 } })
    const p = r.display.detail.aboveGroundWalls.costedAs
    expect(p.design).toMatch(/^RSI 3\.96 wall, costed as: single-stud wood wall, 2x6 R24 Fiberglass Batt, 1" XPS outside$/)
    expect(p.baseline).toBeUndefined()
    expect(r.display.detail.aboveGroundWalls.pickDescriptions.design).toBe('RSI 3.96 wall')
  })

  it('a below-grade RSI pick names the wall it was costed as, from its layers', async () => {
    const r = await run({ belowGradeWalls: { rsi: 3.09 } })
    const p = r.display.detail.belowGradeWalls.costedAs
    expect(p.design).toMatch(/^RSI 3\.09 below-grade wall, costed as: .*XPS/)
    expect(p.design).toContain(r.houses.design.belowGradeWalls.items[0].description)
  })

  it('no costedAs, and no opened category at all, for a below-grade pick that does not apply', async () => {
    const r = await costResolvedHouse({ ...worked, foundation: 'slab' }, { baselineId: 'typicalTier2', designPicks: { belowGradeWalls: { rsi: 3.09 } } })
    expect(r.display.categories.find((c) => c.id === 'belowGradeWalls').status).toBe('notApplicable')
    expect(r.display.detail.belowGradeWalls).toBeUndefined()
  })

  it('the words come as written in the YAML, with no case change in code', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'rsiLevel', rsi: 3.96 } })
    expect(r.display.detail.aboveGroundWalls.costedAs.design).toContain('costed as: single-stud wood wall,')
  })

  it('a built wall and the other cards are described as before', async () => {
    const r = await run(ALL)
    expect(r.display.detail.aboveGroundWalls.costedAs).toEqual({})
    expect(r.display.detail.windowsDoors.costedAs).toEqual({})
  })
})

describe('gate 2, finding 1: own-price marks on the list, the headline and the pair', () => {
  it('a figure fed by an own price is marked per house; others are not', async () => {
    const base = await run({ windowsDoors: { u: 1.22 }, ventilation: { sre: 75 } })
    const win = base.houses.design.windowsDoors.items[0]
    const r = await run({ windowsDoors: { u: 1.22 }, ventilation: { sre: 75 } }, {
      ownPrices: [{ option: win.from.value, context: win.item.value.context, material: 30, labour: 8, unit: '$/sqft', typedOn: '2026-12-17' }],
    })
    const d = r.display
    expect(d.categories.find((c) => c.id === 'windowsDoors').ownPrice).toEqual({ design: true, baseline: false })
    expect(d.categories.find((c) => c.id === 'ventilation').ownPrice).toEqual({ design: false, baseline: false })
    expect(d.headline.ownPrice).toEqual({ design: true, baseline: false })
    const split = d.detail.windowsDoors.split
    if (split.available) expect(split.ownPrice).toEqual({ material: { design: true, baseline: false }, labour: { design: true, baseline: false } })
  })

  it('the pair is marked only for the part that was typed', async () => {
    const base = await run({ windowsDoors: { u: 1.22 } })
    const win = base.houses.design.windowsDoors.items[0]
    const door = base.houses.design.windowsDoors.items[1]
    const r = await run({ windowsDoors: { u: 1.22 } }, {
      ownPrices: [
        { option: win.from.value, context: win.item.value.context, material: 30, unit: '$/sqft', typedOn: '2026-12-17' },
        { option: door.from.value, context: door.item.value.context, labour: 5, unit: '$/opening', typedOn: '2026-12-17' },
      ],
    })
    const s = r.display.detail.windowsDoors.split
    if (s.available) {
      expect(s.ownPrice.material.design).toBe(true)
      expect(s.ownPrice.labour.design).toBe(true)
    }
  })

  it('nothing typed, nothing marked', async () => {
    const r = await run(ALL)
    expect(r.display.headline.ownPrice).toEqual({ design: false, baseline: false })
    for (const c of r.display.categories.filter((x) => x.figure)) expect(c.ownPrice).toEqual({ design: false, baseline: false })
    for (const d of Object.values(r.display.detail)) if (d.split.available) expect(d.split.ownPrice.material).toEqual({ design: false, baseline: false })
  })
})

describe('gate 2, finding 2: a water heater part is one option whatever heater it serves', () => {
  it('the 240 V circuit of a heat pump and of the electric tank is listed once, for both houses, and one price serves both', async () => {
    const r = await costResolvedHouse({ ...worked, foundation: 'slab' }, { baselineId: 'typicalTier2', designPicks: { waterHeating: { type: 'dhwElectric|2.35' } } })
    const circuits = r.display.detail.waterHeating.prices.filter((p) => p.slot === 'circuit240v')
    expect(circuits).toHaveLength(1)
    expect(circuits[0].houses).toEqual(['design', 'baseline'])
    expect(circuits[0].option).toBe('water-heater-parts.circuit240v')
    const typed = await costResolvedHouse({ ...worked, foundation: 'slab' }, {
      baselineId: 'typicalTier2', designPicks: { waterHeating: { type: 'dhwElectric|2.35' } },
      ownPrices: [{ option: 'water-heater-parts.circuit240v', total: 450, unit: '$/dwelling unit', typedOn: '2026-12-17' }],
    })
    const [d, b] = ['design', 'baseline'].map((h) => typed.houses[h].waterHeating.items.find((i) => i.slot === 'circuit240v').unitCost.used.value)
    expect(d).toBe(450)
    expect(b).toBe(450)
    expect(typed.display.detail.waterHeating.madeOf.unchanged.map((x) => x.slot)).toContain('circuit240v')
  })
})

describe('gate 2, finding 3: RSI levels to two decimals, as on the Points tab', () => {
  it('below-grade and above-ground picks, in descriptions and costedAs', async () => {
    const r = await run({ belowGradeWalls: { rsi: 3.9 }, aboveGroundWalls: { kind: 'rsiLevel', rsi: 3.96 } })
    expect(r.display.detail.belowGradeWalls.pickDescriptions.design).toBe('RSI 3.90 below-grade wall')
    expect(r.display.detail.belowGradeWalls.costedAs.design).toMatch(/^RSI 3\.90 below-grade wall, costed as:/)
    expect(r.display.detail.aboveGroundWalls.pickDescriptions.design).toBe('RSI 3.96 wall')
  })
})

describe('gate 4: a signed pair, and a category with nothing priced says so', () => {
  it('the material and labour pair carries a sign and its word', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'built', wall: wood({ contInsThickness: '1"', claddingId: 'fiber_cement' }) } })
    const s = r.display.detail.aboveGroundWalls.split
    expect(s.available).toBe(true)
    for (const part of ['material', 'labour']) {
      const sign = s[part].value > 0 ? 'more' : s[part].value < 0 ? 'less' : 'same'
      expect(s.signs[part]).toMatchObject({ sign, signWord: { kind: 'builtIn', from: `data/cost/display-words.yaml#sign_words.${sign}` } })
    }
  })

  it('a category neither house prices (untested airtightness in both) says so, with no pair, rows or editor', async () => {
    const r = await run({})
    const d = r.display.detail.airtightness
    expect(d.nothingPriced).toBe(true)
    expect(d.nothingPricedWords).toMatchObject({ value: 'Nothing in this category is priced for either house.', kind: 'builtIn' })
    expect(d.split.available).toBe(false)
    expect(d.split.material).toBeUndefined()
    expect(d.madeOf.rows).toEqual([])
    expect(d.prices).toEqual([])
    expect(d.quantityLine).toBeUndefined()
    expect(r.display.detail.ventilation.nothingPriced).toBeUndefined()
  })
})

describe('gate 5: wording', () => {
  it('a category with nothing priced gives the nothing-priced words as its split reason', async () => {
    const r = await run({})
    expect(r.display.detail.airtightness.split.reason).toBe(r.display.detail.airtightness.nothingPricedWords.value)
  })

  it('no below-grade layer description holds a comma, so the costed-as list reads layer by layer', async () => {
    const r = await run({ belowGradeWalls: { rsi: 3.9 } })
    for (const l of r.houses.design.belowGradeWalls.items) expect(l.description, l.slot).not.toContain(',')
    const layers = r.houses.design.belowGradeWalls.items.length
    expect(r.display.detail.belowGradeWalls.costedAs.design.split('costed as: ')[1].split(', ')).toHaveLength(layers)
  })

  it('the same material has one spelling in both wall categories', async () => {
    const r = await run({ belowGradeWalls: { rsi: 3.9 }, aboveGroundWalls: { kind: 'rsiLevel', rsi: 3.96 } })
    const text = JSON.stringify(r.display.detail)
    expect(text).not.toMatch(/fibreglass/i)
    expect(r.display.detail.belowGradeWalls.madeOf.unchanged.some((x) => x.description === 'Fiberglass Batt 2x6 R20')).toBe(true)
  })
})
