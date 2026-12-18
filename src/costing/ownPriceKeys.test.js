// @vitest-environment node
// Own prices are filed under a stable key: the option and the item's slot for the four list categories, the part
// for a water heater part, the YAML key for a wall layer. Never a list position. A price whose stored unit is not
// the item's is ignored, and the record says why.
import { describe, it, expect } from 'vitest'
import { costHouse } from './index.js'
import { calculateCategories, prepareCategories, categoryRequests } from './engine.js'
import { getUnitCosts } from '../costSystem/index.js'
import builtIn from './builtIn.js'
import { applyOwnPrices } from './steps/ownPrices.js'
import { INPUTS } from './exampleInputs.js'

const words = builtIn.displayWords.own_price_words
const lineOf = (r, category, slot, house = 'design') => r.houses[house][category][category === 'aboveGroundWalls' ? 'layers' : 'items'].find((l) => l.slot === slot)
const worked = (ownPrices = []) => costHouse({ ...INPUTS.worked, ownPrices })

describe('the key an item is filed under', () => {
  it('a list item is its option and slot; its source is the YAML row it was read from', async () => {
    const r = await worked()
    expect(lineOf(r, 'windowsDoors', 'windows').from).toMatchObject({ value: 'windowsDoors.1.22.windows', from: 'data/cost/taxonomy-lookup.yaml#windowsDoors.1.22[0]' })
    expect(lineOf(r, 'windowsDoors', 'doors').from).toMatchObject({ value: 'windowsDoors.1.22.doors', from: 'data/cost/taxonomy-lookup.yaml#windowsDoors.1.22[1]' })
    expect(lineOf(r, 'ventilation', 'hrv').from.value).toBe('ventilation.75.hrv')
    expect(lineOf(r, 'airtightness', 'airSealing').from.value).toBe('airtightness.1.5.airSealing')
    expect(lineOf(r, 'waterHeating', 'waterHeater').from).toMatchObject({ value: 'waterHeating.dhwGas|0.92.waterHeater', from: 'data/cost/taxonomy-lookup.yaml#waterHeating.dhwGas|0.92[0]' })
  })

  it('a water heater part is filed under the part; its source is its row under the heater', async () => {
    const r = await worked()
    expect(lineOf(r, 'waterHeating', 'venting').from).toMatchObject({ value: 'water-heater-parts.venting', from: 'data/cost/water-heater-parts.yaml#dhwGas|0.92[0]' })
    expect(lineOf(r, 'waterHeating', 'receptacle120v').from).toMatchObject({ value: 'water-heater-parts.receptacle120v', from: 'data/cost/water-heater-parts.yaml#dhwGas|0.92[3]' })
  })

  it('a price for the windows never lands on the doors', async () => {
    const r = await worked([{ option: 'windowsDoors.1.22.windows', context: lineOf(await worked(), 'windowsDoors', 'windows').item.value.context, material: 38.5, labour: 9.25, unit: '$/sqft' }])
    expect(lineOf(r, 'windowsDoors', 'windows').unitCost.used.value).toBe(47.75)
    expect(lineOf(r, 'windowsDoors', 'doors').unitCost.own).toBeUndefined()
  })

  it('the display offers each price under its stable key', async () => {
    const r = await worked()
    const options = r.display.detail.windowsDoors.prices.map((p) => p.option)
    expect(options).toEqual(expect.arrayContaining(['windowsDoors.1.22.windows', 'windowsDoors.1.22.doors']))
  })
})

describe('the stored unit must be the item\'s unit', () => {
  it('a windows price stored per opening is ignored, the returned price used, and the record says why', async () => {
    const base = await worked()
    const win = lineOf(base, 'windowsDoors', 'windows')
    const r = await worked([{ option: win.from.value, context: win.item.value.context, total: 47.75, unit: '$/opening' }])
    const line = lineOf(r, 'windowsDoors', 'windows')
    expect(line.unitCost.own).toBeUndefined()
    expect(line.unitCost.used.value).toBe(win.unitCost.used.value)
    expect(line.unitCost.ownIgnored).toBe(words.wrongUnit)
    expect(r.differences.house.exact.value).toBe(base.differences.house.exact.value)
  })

  it('an own price with no unit is ignored the same way', async () => {
    const win = lineOf(await worked(), 'windowsDoors', 'windows')
    const r = await worked([{ option: win.from.value, context: win.item.value.context, total: 47.75 }])
    expect(lineOf(r, 'windowsDoors', 'windows').unitCost.ownIgnored).toBe(words.wrongUnit)
  })

  it('a per-inch fill takes a price per inch, and ignores one per sq ft', async () => {
    const base = await costHouse(INPUTS.doubleStud)
    const fill = lineOf(base, 'aboveGroundWalls', 'cavityInsulation')
    const depth = fill.item.value.context.installed_depth_in
    const price = (unit) => [{ option: fill.from.value, context: fill.item.value.context, total: 0.5, unit }]
    const perInch = await costHouse({ ...INPUTS.doubleStud, ownPrices: price('$/sqft/in') })
    expect(lineOf(perInch, 'aboveGroundWalls', 'cavityInsulation').unitCost.used.value).toBeCloseTo(0.5 * depth, 10)
    const perSqFt = await costHouse({ ...INPUTS.doubleStud, ownPrices: price('$/sqft') })
    const ignored = lineOf(perSqFt, 'aboveGroundWalls', 'cavityInsulation').unitCost
    expect(ignored.own).toBeUndefined()
    expect(ignored.ownIgnored).toBe(words.wrongUnit)
    expect(ignored.used.value).toBe(fill.unitCost.used.value)
  })

  it('a per-inch fill keeps its price we found per inch once an own price is typed', async () => {
    const base = await costHouse(INPUTS.doubleStud)
    const fill = lineOf(base, 'aboveGroundWalls', 'cavityInsulation')
    const depth = fill.item.value.context.installed_depth_in
    const r = await costHouse({ ...INPUTS.doubleStud, ownPrices: [{ option: fill.from.value, context: fill.item.value.context, total: 0.5, unit: '$/sqft/in' }] })
    const price = r.display.detail.aboveGroundWalls.prices.find((p) => p.option === fill.from.value)
    expect(price.own).toBeDefined()
    expect(price.perInch.returned).toMatchObject({ value: Math.round((fill.unitCost.returned.value / depth) * 100) / 100, unit: '$/sqft/in', kind: 'calculated' })
    expect(price.perInch.used.value).toBe(0.5)
  })

  it('the words for an ignored price come from display-words.yaml and name no tool', () => {
    for (const text of Object.values(words)) {
      expect(typeof text).toBe('string')
      expect(text).not.toMatch(/cost system/i)
    }
  })

  it('a price typed material only, on an item with no split, is ignored with the YAML words', () => {
    const it0 = { slot: 's', from: 'a', item: { itemId: 'x', takeoffUnit: 'per_opening' }, entry: { amount_overall: 2 } }
    const [r] = applyOwnPrices([it0], { a: { material: 5, unit: '$/opening' } })
    expect(r.unitCost.ownIgnored).toBe(words.needsBoth)
    const [u] = applyOwnPrices([it0], { a: { total: 5, unit: '$/sqft' } })
    expect(u.unitCost).toMatchObject({ used: 2, ownIgnored: words.wrongUnit })
  })
})

describe('builder words', () => {
  it('no word the Cost tab shows from display-words.yaml names the cost system', () => {
    const strings = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : [])
    for (const text of strings(builtIn.displayWords)) expect(text).not.toMatch(/cost system/i)
  })
})

describe('one result per category', () => {
  it('calculateCategories leaves above-ground walls to the wall record', async () => {
    const prepared = prepareCategories(INPUTS.worked)
    const answers = {}
    for (const { category, house, items } of categoryRequests(prepared)) {
      answers[category] ??= {}
      answers[category][house] = await getUnitCosts(items)
    }
    const out = calculateCategories(prepared, answers)
    expect(Object.keys(out)).not.toContain('aboveGroundWalls')
    expect(Object.keys(out)).toEqual(['belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating'])
  })
})
