// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { applyOwnPrices, ownPriceKey } from './ownPrices.js'

const item = (from, extra = {}) => ({
  slot: 's', from, quantity: 100, quantityUnit: 'sqft',
  item: { itemId: 'a.b', takeoffUnit: 'per_sqft_wall', ...extra.item }, ...extra.top,
})
const withEntry = (i, overall, material = null, labour = null) =>
  ({ ...i, entry: { amount_overall: overall, amount_material: material, amount_labour: labour } })
const NONE = { noEstimate: true, derivation: 'none' }

describe('ownPriceKey', () => {
  it('is the option, plus the context that changes the price, without the installed depth', () => {
    expect(ownPriceKey(item('x.y'))).toBe('x.y')
    expect(ownPriceKey(item('x.y', { item: { context: { airflow_ls: 45, installed_depth_in: 3.5 } } }))).toBe('x.y|airflow_ls=45')
  })
})

describe('applyOwnPrices', () => {
  it('with no own price the returned amount is used, with the M8 split', () => {
    const [r] = applyOwnPrices([withEntry(item('a'), 2.9, 1.8, 1.4)], {})
    expect(r.unitCost.returned).toBe(2.9)
    expect(r.unitCost.own).toBeUndefined()
    expect(r.unitCost.used).toBe(2.9)
    expect(r.unitCost.split.material).toBeCloseTo(1.63125, 10)
  })
  it('material and labour typed: the total follows and the item has a split, beside the returned value', () => {
    const [r] = applyOwnPrices([withEntry(item('a'), 2.9)], { a: { material: 2, labour: 1 } })
    expect(r.unitCost).toMatchObject({ returned: 2.9, own: { material: 2, labour: 1, total: 3 }, used: 3, split: { material: 2, labour: 1 } })
  })
  it('only material typed on an item with a split: labour keeps the split value', () => {
    const [r] = applyOwnPrices([withEntry(item('a'), 2, 1, 1)], { a: { material: 3 } })
    expect(r.unitCost.used).toBe(4)
    expect(r.unitCost.split).toEqual({ material: 3, labour: 1 })
  })
  it('only labour typed on an item with a split: material keeps the split value', () => {
    const [r] = applyOwnPrices([withEntry(item('a'), 2, 1, 1)], { a: { labour: 0.5 } })
    expect(r.unitCost.used).toBe(1.5)
    expect(r.unitCost.split).toEqual({ material: 1, labour: 0.5 })
  })
  it('an item with no split: a total alone is used, with no split', () => {
    const [r] = applyOwnPrices([withEntry(item('a'), 2)], { a: { total: 5 } })
    expect(r.unitCost).toMatchObject({ used: 5, split: null, own: { total: 5 } })
  })
  it('an item with no split and only one of material and labour typed: not used, and the record says why', () => {
    const [r] = applyOwnPrices([withEntry(item('a'), 2)], { a: { material: 5 } })
    expect(r.unitCost.used).toBe(2)
    expect(r.unitCost.own).toBeUndefined()
    expect(r.unitCost.ownIgnored).toMatch(/both material and labour, or a total/)
  })
  it('a per-inch fill is typed per inch per sq ft and multiplied by the depth', () => {
    const fill = item('f', { item: { context: { installed_depth_in: 3.5 } } })
    const [r] = applyOwnPrices([withEntry(fill, 1.4)], { f: { material: 0.2, labour: 0.1 } })
    expect(r.unitCost.used).toBeCloseTo(1.05, 10)
    expect(r.unitCost.split.material).toBeCloseTo(0.7, 10)
    expect(r.unitCost.own).toMatchObject({ material: 0.2, labour: 0.1, perInch: true })
  })
  it('one typed per-inch price serves every depth', () => {
    const deep = item('f', { item: { context: { installed_depth_in: 5.5 } } })
    const shallow = item('f', { item: { context: { installed_depth_in: 1.5 } } })
    const [a, b] = applyOwnPrices([withEntry(deep, 1), withEntry(shallow, 1)], { f: { total: 0.2 } })
    expect(a.unitCost.used).toBeCloseTo(1.1, 10)
    expect(b.unitCost.used).toBeCloseTo(0.3, 10)
  })
  it('an own price fills an item the cost system had no estimate for', () => {
    const [r] = applyOwnPrices([{ ...item('a'), entry: NONE }], { a: { total: 40 } })
    expect(r.unitCost).toMatchObject({ returned: null, used: 40 })
    expect(r.unitCost.noEstimate).toBeUndefined()
  })
  it('an item with no estimate and no own price is used at $0, marked noEstimate', () => {
    const [r] = applyOwnPrices([{ ...item('a'), entry: NONE }], {})
    expect(r.unitCost).toMatchObject({ returned: null, used: 0, split: null, noEstimate: true })
  })
  it('prices for options not among the items are ignored; a price applies wherever the option appears', () => {
    const rs = applyOwnPrices([withEntry(item('a'), 1), withEntry(item('a'), 1), withEntry(item('b'), 1)], { a: { total: 9 }, zzz: { total: 1 } })
    expect(rs.map((r) => r.unitCost.used)).toEqual([9, 9, 1])
  })
  it('carries the unit of the item', () => {
    const rs = applyOwnPrices([
      withEntry(item('a'), 1),
      withEntry(item('b', { item: { takeoffUnit: 'per_opening' } }), 1),
      withEntry(item('c', { item: { takeoffUnit: 'per_dwelling_unit' } }), 1),
    ], {})
    expect(rs.map((r) => r.unitCost.unit)).toEqual(['$/sqft', '$/opening', '$/dwelling unit'])
  })
  it('a negative or non-number price is an error', () => {
    expect(() => applyOwnPrices([withEntry(item('a'), 1)], { a: { total: -1 } })).toThrow(/own price/i)
    expect(() => applyOwnPrices([withEntry(item('a'), 1)], { a: { total: 'x' } })).toThrow(/own price/i)
  })
})
