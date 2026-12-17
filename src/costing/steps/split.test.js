// @vitest-environment node
import { describe, it, expect } from 'vitest'
import split from './split.js'

const entry = (overall, material, labour) => ({ amount_overall: overall, amount_material: material, amount_labour: labour })

describe('split (M8)', () => {
  it('divides the overall amount by the shares of the returned material and labour', () => {
    const s = split(entry(2.9, 1.8, 1.4))
    expect(s.material).toBeCloseTo(1.63125, 10)
    expect(s.labour).toBeCloseTo(1.26875, 10)
  })
  it('material 0: share 0, labour is the overall amount', () => {
    expect(split(entry(2, 0, 1.5))).toEqual({ material: 0, labour: 2 })
  })
  it('labour 0: share 1, material is the overall amount', () => {
    expect(split(entry(2, 1.5, 0))).toEqual({ material: 2, labour: 0 })
  })
  it('no split when material plus labour is 0, either is negative or missing, or there is no estimate', () => {
    expect(split(entry(2, 0, 0))).toBeNull()
    expect(split(entry(2, -1, 3))).toBeNull()
    expect(split(entry(2, 3, -1))).toBeNull()
    expect(split(entry(2, null, 1))).toBeNull()
    expect(split(entry(2, 1, undefined))).toBeNull()
    expect(split({ noEstimate: true, derivation: 'x' })).toBeNull()
  })
})
