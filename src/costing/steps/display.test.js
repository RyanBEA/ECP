// @vitest-environment node
// The record's display section: built from the record alone, every list adding up (M9), every figure traceable.
import { describe, it, expect } from 'vitest'
import { costHouse } from '../index.js'
import { costResolvedHouse } from '../engine.js'
import builtIn from '../builtIn.js'
import { categories } from '../../data/ecpData.js'
import roundForDisplay from './roundForDisplay.js'

const choices = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const wood = (extra) => ({
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding', ...extra,
})
const run = (designPicks, extra = {}) => costHouse({ houseDetails: choices, baselineId: 'typicalTier2', designPicks, ...extra })
// Piece 1's worked house, as a resolved house: its figures are worked by hand in the methodology.
const worked = {
  houseType: 'singleDetached',
  house: {
    id: 'worked', frontageFt: 33, depthFt: 30, storeyHeightFt: 9, rimJoistHeightFt: 1, basementWallHeightFt: 8,
    partyWalls: 0, exteriorDoors: 2, bedrooms: 3, tankSizeGal: 50, floorAreaSqFt: 1980,
  },
  windowsFraction: 0.17, foundation: 'basement', rimJoistCount: 2,
}
const runWorked = (designPicks, extra = {}) => costResolvedHouse(worked, { baselineId: 'typicalTier2', designPicks, ...extra })
const UNIT = builtIn.settings.rounding_unit_dollars
const DETAIL = builtIn.settings.detail_rounding_unit_dollars

describe('the display of the worked house, one wall picked', () => {
  let r, d
  it('costs it', async () => {
    r = await runWorked({ aboveGroundWalls: { kind: 'built', wall: wood() } })
    d = r.display
    expect(d).toBeDefined()
  })

  it('the headline is the house difference shown by M4, with its sign word', () => {
    expect(d.headline.figure.value).toBe(5000)
    expect(d.headline.figure.formula).toBe('M4')
    expect(d.headline.sign).toBe('more')
    expect(d.headline.signWord).toMatchObject({ value: 'more', kind: 'builtIn', from: 'data/cost/display-words.yaml#sign_words.more' })
  })

  it('every category has a figure, status, share and bar; one is picked and costed', () => {
    expect(d.categories.map((c) => c.id)).toEqual(['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating', 'heatedVolume'])
    const walls = d.categories[0]
    expect(walls).toMatchObject({ status: 'costed', picked: true, bar: true })
    expect(walls.figure.value).toBe(5000)
    expect(walls.share.value).toBe(1)
    expect(d.categories.slice(1, 6).every((c) => c.figure.value === 0 && c.share.value === 0 && c.bar === false && c.picked === false)).toBe(true)
    expect(d.pickedCount.value).toBe(1)
  })

  it('the wall shows its two house totals, the baseline rounded and the design as baseline plus the shown difference', () => {
    const t = d.detail.aboveGroundWalls.totals
    // Inside an opened category figures are shown to $50 (Ryan, 2026-12-17); the list keeps $500.
    expect(t.baseline.value).toBe(roundForDisplay(28281.33, DETAIL))
    expect(t.difference.value).toBe(4800)
    expect(t.design.value).toBe(t.baseline.value + 4800)
    expect(Math.abs(t.design.value - 33083.82)).toBeLessThanOrEqual(1.5 * DETAIL)
    expect(d.categories.find((c) => c.id === 'aboveGroundWalls').figure.value).toBe(5000)
  })

  it('its quantity line is in words from the built-in file', () => {
    expect(d.detail.aboveGroundWalls.quantityLine.text).toBe('2,134 sq ft of wall')
    expect(d.detail.windowsDoors.quantityLine.text).toMatch(/^[\d,]+ sq ft of windows and 2 exterior doors$/)
    expect(d.detail.ventilation.quantityLine.text).toBe('once per house')
  })

  it('made-of rows: changed ones only, largest first, rounded by M9 to the category figure, the rest listed as unchanged', () => {
    const m = d.detail.aboveGroundWalls.madeOf
    expect(m.rows.map((x) => x.slot)).toEqual(['continuousInsulation', 'strapping'])
    expect(m.rows.map((x) => x.difference.value)).toEqual([2750, 2050])
    expect(m.rows.reduce((s, x) => s + x.difference.value, 0)).toBe(4800)
    expect(m.rows[0].unitDifference.value).toBe(1.3)
    expect(m.rows[1]).toMatchObject({ onlyIn: 'design' })
    expect(m.unchanged.map((x) => x.slot)).toContain('framing')
    expect(m.unchanged.some((x) => x.slot === 'strapping')).toBe(false)
  })

  it('the worked wall shows a material and labour pair that adds up to its figure', () => {
    const s = d.detail.aboveGroundWalls.split
    expect(s.available).toBe(true)
    expect(s.material.value + s.labour.value).toBe(4800)
  })

  it('a category with an item lacking a split shows totals only, and says why', async () => {
    const other = await runWorked({ aboveGroundWalls: { kind: 'built', wall: wood({ cavityType: '2x6 R22' }) } })
    const s = other.display.detail.aboveGroundWalls.split
    expect(s.available).toBe(false)
    expect(s.reason).toBe("Material and labour aren't shown because a price in this category comes as a total only.")
  })

  it('every item has a per-unit price to the cent for the own-price editor; no own price is in use', () => {
    const rows = d.detail.aboveGroundWalls.prices
    expect(rows.length).toBeGreaterThan(5)
    for (const p of rows) {
      expect(Math.abs(p.used.value * 100 - Math.round(p.used.value * 100))).toBeLessThan(1e-6)
      expect(p.option).toMatch(/^aboveGroundWalls\./)
    }
    expect(d.ownPricesInUse.value).toBe(0)
  })
})

describe('material and labour pair', () => {
  it('appears when every item in both houses has a split, and adds up to the category figure', async () => {
    const r = await runWorked({ aboveGroundWalls: { kind: 'built', wall: wood({ contInsThickness: '1"', claddingId: 'fiber_cement' }) } })
    const s = r.display.detail.aboveGroundWalls.split
    expect(s.available).toBe(true)
    expect(s.material.value + s.labour.value).toBe(r.display.detail.aboveGroundWalls.totals.difference.value)
    expect(s.material.formula).toBe('M9')
  })
})

describe('a headline that is zero or negative', () => {
  it('nothing picked: shares 0, no bars, "same"', async () => {
    const r = await run({})
    expect(r.display.headline).toMatchObject({ sign: 'same' })
    expect(r.display.headline.figure.value).toBe(0)
    expect(r.display.categories.every((c) => c.bar === false && (c.share === undefined || c.share.value === 0))).toBe(true)
    expect(r.display.pickedCount.value).toBe(0)
  })

  it('a cheaper pick reads as less, with a hollow bar', async () => {
    const r = await runWorked({ aboveGroundWalls: { kind: 'rsiLevel', rsi: 2.97 } })
    const c = r.display.categories.find((x) => x.id === 'aboveGroundWalls')
    expect(r.display.headline.figure.value).toBeLessThan(0)
    expect(r.display.headline.sign).toBe('less')
    expect(r.display.headline.signWord.value).toBe('less')
    expect(c).toMatchObject({ bar: true, hollow: true })
    expect(c.share.value).toBe(1)
  })
})

describe('edge cases', () => {
  it('heated volume is listed as not costed, with no figure, in no share, count or sum', async () => {
    const r = await runWorked({ aboveGroundWalls: { kind: 'built', wall: wood() } })
    const h = r.display.categories.find((c) => c.id === 'heatedVolume')
    expect(h).toMatchObject({ id: 'heatedVolume', status: 'notCosted', reason: 'earns points; not costed', picked: false, bar: false, hollow: false })
    expect(r.display.pickedCount.value).toBe(1)
    expect(r.display.categories.filter((c) => c.figure).reduce((s, c) => s + c.figure.value, 0)).toBe(r.display.headline.figure.value)
  })

  it('hollow follows the sign of the exact difference, so a small decrease shown as $0 is still hollow', async () => {
    const r = await runWorked({ aboveGroundWalls: { kind: 'rsiLevel', rsi: 2.97 } })
    const walls = r.display.categories.find((c) => c.id === 'aboveGroundWalls')
    expect(walls.hollow).toBe(r.differences.aboveGroundWalls.exact.value < 0)
    // a decrease that rounds to nothing: the category's shown figure is 0 but its exact is below 0
    const small = await runWorked({ aboveGroundWalls: { kind: 'built', wall: wood({ contInsThickness: '1"', cavityType: '2x6 R22' }) } })
    const c = small.display.categories.find((x) => x.id === 'aboveGroundWalls')
    expect(small.differences.aboveGroundWalls.exact.value).toBeLessThan(0)
    expect(c.figure.value).toBe(0)
    expect(c.hollow).toBe(true)
    for (const other of r.display.categories.filter((x) => x.status !== 'costed')) expect(other.hollow).toBe(false)
  })
})

describe('not costed and not applicable', () => {
  it('a below-grade pick on a slab is not applicable, with its reason, and is not counted', async () => {
    const r = await costHouse({
      houseDetails: { ...choices, foundation: 'slab' }, baselineId: 'typicalTier2',
      designPicks: { belowGradeWalls: { rsi: 3.9 }, windowsDoors: { u: 1.22 } },
    })
    const c = r.display.categories.find((x) => x.id === 'belowGradeWalls')
    expect(c).toMatchObject({ status: 'notApplicable', reason: 'No below-grade wall on a slab', picked: true, bar: false })
    expect(c.figure).toBeUndefined()
    expect(r.display.detail.belowGradeWalls).toBeUndefined()
    expect(r.display.pickedCount.value).toBe(1)
  })
})

describe('own prices', () => {
  it('count once however many houses show the item, and show beside the returned price', async () => {
    const base = await run({ windowsDoors: { u: 1.22 } })
    const line = base.houses.design.windowsDoors.items[1]
    const r = await run({ windowsDoors: { u: 1.22 } }, {
      ownPrices: [{ option: line.from.value, context: line.item.value.context, material: 100, labour: 50, unit: '$/opening', typedOn: '2026-12-17' }],
    })
    expect(r.display.ownPricesInUse.value).toBe(1)
    const row = r.display.detail.windowsDoors.prices.find((p) => p.own)
    expect(row.own.value).toMatchObject({ material: 100, labour: 50 })
    expect(row.used.value).toBe(150)
    expect(row.returned.value).not.toBe(150)
  })
})

// ---- The sweep -----------------------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const card = (id) => categories.find((c) => c.id === id).options.map((o) => o.value)
const OPTIONS = {
  aboveGroundWalls: builtIn.assumedWalls.map((w) => ({ kind: 'rsiLevel', rsi: w.rsiLevel })),
  belowGradeWalls: [2.98, ...card('belowGradeWalls')].map((rsi) => ({ rsi })),
  windowsDoors: [1.61, ...card('windowsDoors')].map((u) => ({ u })),
  airtightness: [null, ...card('airTightness')].map((ach) => ({ ach })),
  ventilation: card('hrv').map((sre) => ({ sre })),
  waterHeating: [
    { type: 'electricTank' },
    ...card('dhwElectric').map((v) => ({ type: `dhwElectric|${v}` })),
    ...card('dhwGas').map((v) => ({ type: `dhwGas|${v}` })),
  ],
}

// A path inside the record: "houses.design.aboveGroundWalls.layers[3].unitCost.used".
function resolves(record, path) {
  let node = record
  for (const part of path.split('.')) {
    const [, name, index] = /^([^[]+)(?:\[(\d+)\])?$/.exec(part)
    if (node === null || typeof node !== 'object' || !(name in node)) return false
    node = node[name]
    if (index !== undefined) node = Array.isArray(node) ? node[Number(index)] : undefined
    if (node === undefined) return false
  }
  return true
}
function everyValue(node, visit) {
  if (node && typeof node === 'object') {
    if (node.kind === 'calculated') visit(node)
    for (const v of Object.values(node)) everyValue(v, visit)
  }
}

describe('200 seeded pick sets on the worked house, own prices among them', () => {
  it('every displayed list adds up and stays within its bound; every operand path resolves', async () => {
    const random = mulberry32(20261217)
    const choose = (list) => list[Math.floor(random() * list.length)]
    let negatives = 0
    let pairs = 0
    let ownSeen = 0
    for (let n = 0; n < 200; n++) {
      const designPicks = {}
      for (const [category, options] of Object.entries(OPTIONS)) designPicks[category] = random() < 0.55 ? choose(options) : null
      const baselineId = random() < 0.5 ? 'typicalTier2' : 'codeMinimum'
      let ownPrices = []
      if (random() < 0.4) {
        const first = await runWorked(designPicks, { baselineId })
        const lines = Object.entries(first.houses.design)
          .flatMap(([category, h]) => (h.layers ?? h.items ?? []).map((l) => l))
          .filter(() => random() < 0.3)
        ownPrices = lines.map((l) => ({
          // Filed in the item's own unit: an own price in another unit is ignored.
          option: l.from.value, context: l.item.value.context, unit: `${l.unitCost.used.unit}${l.item.value.context?.installed_depth_in === undefined ? '' : '/in'}`, typedOn: '2026-12-17',
          ...(random() < 0.5 ? { total: Math.round(random() * 4000) / 100 } : { material: Math.round(random() * 2000) / 100, labour: Math.round(random() * 2000) / 100 }),
        }))
      }
      const r = await runWorked(designPicks, { baselineId, ownPrices })
      const { display: d } = r
      const label = `set ${n}`

      // The categories add up to the headline; each is within one unit of its exact difference.
      const figures = d.categories.filter((c) => c.figure)
      expect(figures.reduce((s, c) => s + c.figure.value, 0), label).toBeCloseTo(d.headline.figure.value, 6)
      for (const c of figures) {
        expect(Math.abs(c.figure.value - r.differences[c.id].exact.value), `${label} ${c.id}`).toBeLessThanOrEqual(UNIT + 1e-6)
        expect(Math.abs(c.figure.value % UNIT), label).toBe(0)
        if (c.figure.value < 0) negatives++
      }
      expect(Math.abs(d.headline.figure.value - r.differences.house.exact.value)).toBeLessThanOrEqual(UNIT / 2 + 1e-6)

      for (const [category, detail] of Object.entries(d.detail)) {
        const shown = detail.totals.difference.value
        const exact = r.differences[category].exact.value
        // Inside an opened category every figure is to $50: within one unit of its exact figure.
        expect(Math.abs(shown - exact), `${label} ${category} difference`).toBeLessThanOrEqual(DETAIL / 2 + 1e-6)
        expect(Math.abs(shown % DETAIL)).toBe(0)
        // The made-of rows add up to the category's shown difference, each within one unit of its exact figure.
        expect(detail.madeOf.rows.reduce((s, x) => s + x.difference.value, 0), `${label} ${category} rows`).toBeCloseTo(shown, 6)
        for (const row of detail.madeOf.rows) {
          const source = r.differences[category].madeOf.find((m) => m.slot === row.slot && m.instance === row.instance)
          expect(Math.abs(row.difference.value - source.difference.value), `${label} ${category} ${row.slot}`).toBeLessThanOrEqual(DETAIL + 1e-6)
        }
        // The two house totals: baseline within half a unit, design within one and a half ($75), and they subtract to the figure.
        const b = r.houses.baseline[category].cost.value
        const ds = r.houses.design[category].cost.value
        expect(Math.abs(detail.totals.baseline.value - b)).toBeLessThanOrEqual(DETAIL / 2 + 1e-6)
        expect(Math.abs(detail.totals.design.value - ds), `${label} ${category} design`).toBeLessThanOrEqual(1.5 * DETAIL + 1e-6)
        expect(detail.totals.design.value - detail.totals.baseline.value).toBeCloseTo(shown, 6)
        // The material and labour pair adds up to the shown difference.
        if (detail.split.available) {
          pairs++
          expect(detail.split.material.value + detail.split.labour.value, `${label} ${category} pair`).toBeCloseTo(shown, 6)
          expect(Math.abs(detail.split.material.value - r.differences[category].split.material.value)).toBeLessThanOrEqual(DETAIL + 1e-6)
        }
      }
      ownSeen += d.ownPricesInUse.value

      // Shares: of the sum of absolute exact differences; no bar when that sum is zero.
      const absSum = figures.reduce((s, c) => s + Math.abs(r.differences[c.id].exact.value), 0)
      for (const c of figures) {
        expect(c.share.value).toBeCloseTo(absSum === 0 ? 0 : Math.abs(r.differences[c.id].exact.value) / absSum, 10)
        expect(c.bar).toBe(c.share.value > 0)
      }
      // The picked, costed categories counted.
      expect(d.pickedCount.value).toBe(d.categories.filter((c) => c.status === 'costed' && c.picked).length)

      // Every calculated value in the record names operands that exist in the record.
      if (n % 10 === 0) {
        everyValue(r, (v) => { for (const p of v.of) expect(resolves(r, p), `${label}: ${p}`).toBe(true) })
      }
    }
    expect(negatives).toBeGreaterThan(0)
    expect(pairs).toBeGreaterThan(0)
    expect(ownSeen).toBeGreaterThan(0)
  }, 120000)
})
