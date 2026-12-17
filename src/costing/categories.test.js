// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { prepareCategories, categoryRequests, calculateCategories } from './engine.js'
import { ownPriceKey } from './steps/ownPrices.js'
import { getUnitCosts } from '../costSystem/index.js'

const details = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const CATS = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']
const designPicks = {
  belowGradeWalls: { rsi: 3.9 }, windowsDoors: { u: 1.22 }, airtightness: { ach: 1.5 },
  ventilation: { sre: 75 }, waterHeating: { type: 'dhwElectric|2.35' },
}
const prep = (over = {}) => prepareCategories({ houseDetails: details, designPicks, baselineId: 'typicalTier2', ...over })
const flat = (c) => ({ amount_overall: c, amount_material: null, amount_labour: null })
const split = (c, m, l) => ({ amount_overall: c, amount_material: m, amount_labour: l })

// Answers built from the requests, one entry per item, from entryFor(item).
function answer(prepared, entryFor) {
  const answers = {}
  for (const { category, house, items } of categoryRequests(prepared)) {
    answers[category] ??= {}
    answers[category][house] = { entries: items.map(entryFor) }
  }
  return answers
}

describe('prepareCategories and categoryRequests (ask)', () => {
  it('one request per category per house, for the six categories', () => {
    const p = prep()
    const reqs = categoryRequests(p)
    for (const c of CATS) for (const h of ['design', 'baseline']) {
      if (c === 'airtightness' && h === 'baseline') continue // Typical Tier 2 is untested: no items
      expect(reqs.filter((r) => r.category === c && r.house === h)).toHaveLength(1)
    }
    expect(reqs.every((r) => r.items.length > 0 && r.items.every((i) => i.itemId && i.takeoffUnit))).toBe(true)
  })
  it('an unpicked design card takes the baseline pick, ventilation resolved for the house', () => {
    const p = prepareCategories({ houseDetails: { ...details, foundation: 'slab' }, designPicks: {}, baselineId: 'typicalTier2' })
    expect(p.categories.ventilation.design.pick).toEqual({ sre: 75 })
    expect(p.categories.ventilation.baseline.pick).toEqual({ sre: 75 })
    const q = prep()
    expect(q.categories.ventilation.baseline.pick).toEqual({ sre: 65 })
    expect(q.categories.windowsDoors.design.pickFrom).toBe('user')
    expect(prep({ designPicks: {} }).categories.windowsDoors.design.pickFrom).toBe('baseline')
  })
  it.each(['slab', 'crawlSpace'])('below-grade picked on %s: notApplicable, and no request for that category', (foundation) => {
    const p = prep({ houseDetails: { ...details, foundation } })
    for (const h of ['design', 'baseline']) {
      expect(p.categories.belowGradeWalls[h].status).toBe('notApplicable')
      expect(p.categories.belowGradeWalls[h].reason).toMatch(/No below-grade wall on a (slab|vented crawl space)/)
    }
    expect(categoryRequests(p).filter((r) => r.category === 'belowGradeWalls')).toEqual([])
    const done = calculateCategories(p, answer(p, () => flat(1)), {})
    expect(done.belowGradeWalls).toMatchObject({ status: 'notApplicable' })
    expect(done.belowGradeWalls.reason).toMatch(/No below-grade wall/)
  })
  it('an unknown baseline is an error naming it', () => {
    expect(() => prep({ baselineId: 'nope' })).toThrow(/nope/)
  })
})

describe('calculateCategories', () => {
  it('category cost is the sum of unit cost used x quantity, per house', () => {
    const p = prep()
    const done = calculateCategories(p, answer(p, () => flat(2)), {})
    const w = done.windowsDoors
    const expected = p.categories.windowsDoors.design.items.reduce((s, i) => s + 2 * i.quantity, 0)
    expect(w.status).toBe('costed')
    expect(w.houses.design.cost.value).toBeCloseTo(expected, 8)
    expect(w.houses.design.items[0].unitCost.used.value).toBe(2)
    expect(w.houses.design.items[0].unitCost.returned.value).toBe(2)
  })
  it('a category has a split only when every item in it, in both houses, has one', () => {
    const p = prep()
    const all = calculateCategories(p, answer(p, () => split(2, 1, 1)), {})
    expect(all.windowsDoors.split.available).toBe(true)
    expect(all.windowsDoors.houses.design.split.material.value + all.windowsDoors.houses.design.split.labour.value)
      .toBeCloseTo(all.windowsDoors.houses.design.cost.value, 8)
    // the baseline house's windows has no split on one item
    const some = calculateCategories(p, answer(p, (i) => (i.itemId === p.categories.windowsDoors.baseline.items[0].item.itemId ? flat(2) : split(2, 1, 1))), {})
    expect(some.windowsDoors.split.available).toBe(false)
    expect(some.windowsDoors.split.reason).toMatch(/no material and labour split/i)
  })
  it('own prices on every item give a category a split, and one own price changes both houses', () => {
    const p = prep({ designPicks: {} })
    const key = (h) => ownPriceKey(p.categories.windowsDoors[h].items[0])
    const base = calculateCategories(p, answer(p, () => flat(2)), {})
    const own = calculateCategories(p, answer(p, () => flat(2)), { [key('design')]: { total: 10 } })
    const q = p.categories.windowsDoors.design.items[0].quantity
    expect(own.windowsDoors.houses.design.items[0].unitCost.own.value.total).toBe(10)
    expect(own.windowsDoors.houses.design.items[0].unitCost.returned.value).toBe(2)
    expect(own.windowsDoors.houses.baseline.items[0].unitCost.used.value).toBe(10)
    expect(own.windowsDoors.houses.design.cost.value - base.windowsDoors.houses.design.cost.value).toBeCloseTo(8 * q, 8)
  })
  it('a water heater part with no estimate costs $0 and is marked; water heating stays costed', () => {
    const p = prep()
    const parts = (h) => p.categories.waterHeating[h].items.filter((i) => i.part)
    expect(parts('design').length).toBeGreaterThan(0)
    const partIds = new Set(parts('design').map((i) => i.item.itemId))
    const done = calculateCategories(p, answer(p, (i) => (partIds.has(i.itemId) ? { noEstimate: true, derivation: 'none' } : flat(100))), {})
    const wh = done.waterHeating
    expect(wh.status).toBe('costed')
    const marked = wh.houses.design.items.filter((i) => i.unitCost.noEstimate === true)
    expect(marked.length).toBe(parts('design').length)
    expect(marked.every((i) => i.cost.value === 0 && i.unitCost.used.value === 0)).toBe(true)
    expect(wh.houses.design.cost.value).toBeGreaterThan(0)
  })
  it('any other item with no estimate makes the category notCosted, in plain words', () => {
    const p = prep()
    const first = p.categories.ventilation.design.items[0].item.itemId
    const done = calculateCategories(p, answer(p, (i) => (i.itemId === first ? { noEstimate: true, derivation: 'x' } : flat(1))), {})
    expect(done.ventilation.status).toBe('notCosted')
    expect(done.ventilation.reason).toMatch(/no estimate/i)
    expect(done.windowsDoors.status).toBe('costed')
  })
  it('an untested airtightness has no items and costs $0', () => {
    const p = prep({ designPicks: {} })
    const done = calculateCategories(p, answer(p, () => flat(1)), {})
    expect(done.airtightness.houses.design.items).toEqual([])
    expect(done.airtightness.houses.design.cost.value).toBe(0)
  })
  it('works end to end on the stand-in cost system, every category costed', async () => {
    const p = prep()
    const answers = {}
    for (const { category, house, items } of categoryRequests(p)) {
      answers[category] ??= {}
      answers[category][house] = await getUnitCosts(items)
    }
    const done = calculateCategories(p, answers, {})
    for (const c of CATS) expect(['costed', 'notCosted']).toContain(done[c].status)
    expect(done.windowsDoors.status).toBe('costed')
  })
})
