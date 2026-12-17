// @vitest-environment node
// What each category sends across the seam and what comes back (cost tab design 5.3, 5.5, 8): the units
// and contexts of every option's items, answered by whatever sits behind getUnitCosts.
import { describe, it, expect } from 'vitest'
import builtIn from './builtIn.js'
import { storedHouse } from './steps/storedHouse.js'
import categoryItems from './steps/categoryItems.js'
import { categories } from '../data/ecpData.js'
import { getUnitCosts } from '../costSystem/index.js'

const worked = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const stored = storedHouse(worked, builtIn)
const card = (id) => categories.find((c) => c.id === id).options.map((o) => o.value)

const everyPick = () => [
  ...builtIn.assumedWalls.map((w) => ['aboveGroundWalls', { kind: 'rsiLevel', rsi: w.rsiLevel }]),
  ...[2.98, ...card('belowGradeWalls')].map((rsi) => ['belowGradeWalls', { rsi }]),
  ...[1.61, ...card('windowsDoors')].map((u) => ['windowsDoors', { u }]),
  ...[null, ...card('airTightness')].map((ach) => ['airtightness', { ach }]),
  ...card('hrv').map((sre) => ['ventilation', { sre }]),
  ['waterHeating', { type: 'electricTank' }],
  ...card('dhwElectric').map((v) => ['waterHeating', { type: `dhwElectric|${v}` }]),
  ...card('dhwGas').map((v) => ['waterHeating', { type: `dhwGas|${v}` }]),
]
const itemsOf = (category, pick, house = stored) => categoryItems(category, pick, house, builtIn).items ?? []

const QUANTITY_KEYS = ['quantity', 'area', 'sqft']
const keysDeep = (v, found = []) => {
  if (Array.isArray(v)) v.forEach((x) => keysDeep(x, found))
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { found.push(k.toLowerCase()); keysDeep(x, found) }
  return found
}
const CATEGORIES = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']

describe('units and context across the seam', () => {
  it('a request for a window and a door carries per_sqft_window and per_opening', async () => {
    const { request: sent } = await getUnitCosts(itemsOf('windowsDoors', { u: 1.61 }).map((i) => i.item))
    const unitOf = (prefix) => sent.targets.find((t) => t.target_id.startsWith(prefix)).takeoff_unit
    expect(unitOf('window.')).toBe('per_sqft_window')
    expect(unitOf('door.')).toBe('per_opening')
  })

  it('no request for any pick of any category contains a quantity, and every target carries a unit', async () => {
    for (const [category, pick] of everyPick()) {
      const items = itemsOf(category, pick).map((i) => i.item)
      if (items.length === 0) continue
      const { request: sent } = await getUnitCosts(items)
      const keys = keysDeep(sent)
      for (const banned of QUANTITY_KEYS) expect(keys, `${category} ${JSON.stringify(pick)}`).not.toContain(banned)
      sent.targets.forEach((t) => expect(typeof t.takeoff_unit, `${category} ${t.target_id}`).toBe('string'))
    }
  })

  it('every item every pick asks for is costed when sent with its own unit and context', async () => {
    const wrong = []
    for (const [category, pick] of everyPick()) {
      const items = itemsOf(category, pick).map((i) => i.item)
      if (items.length === 0) continue
      const { entries } = await getUnitCosts(items)
      entries.forEach((e, i) => { if (e.noEstimate) wrong.push(`${category} ${JSON.stringify(pick)} ${items[i].itemId}: ${e.derivation}`) })
    }
    expect(wrong).toEqual([])
  })
})

describe('material and labour split', () => {
  const rowsOf = async (category) => {
    const found = []
    for (const [cat, pick] of everyPick()) {
      if (cat !== category) continue
      const items = itemsOf(cat, pick).map((i) => i.item)
      if (items.length) found.push(...(await getUnitCosts(items)).entries)
    }
    return found
  }

  it('most answers for the items the cost tab added carry material and labour that add up to the overall amount', async () => {
    let all = 0
    let split = 0
    for (const category of ['belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']) {
      for (const e of await rowsOf(category)) {
        all++
        if (typeof e.amount_material === 'number' && typeof e.amount_labour === 'number') {
          split++
          expect(e.amount_material + e.amount_labour).toBeCloseTo(e.amount_overall, 6)
        }
      }
    }
    expect(split / all).toBeGreaterThan(0.5)
  })

  // Ventilation has one item, the HRV, which carries a split so the split path is exercised there.
  it('every other category has at least one answer with neither material nor labour', async () => {
    for (const category of CATEGORIES.filter((c) => c !== 'ventilation')) {
      const neither = (await rowsOf(category)).filter((e) => e.amount_material === null && e.amount_labour === null)
      expect(neither.length, category).toBeGreaterThan(0)
    }
  })
})
