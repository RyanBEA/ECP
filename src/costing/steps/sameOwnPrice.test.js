// @vitest-environment node
import { describe, it, expect } from 'vitest'
import difference from './difference.js'

const layer = (itemId, unitCost) => ({
  slot: 'continuousInsulation', instance: 1, item: { itemId }, description: 'x', match: 'exact', drawnFrom: null, unitCost,
})
const wall = (l) => ({ status: 'costed', layers: [l], cost: l.unitCost * 100 })

describe('difference: a row is the same only at the same unit cost used (spec 5.6)', () => {
  it('two options matched to one item are the same while both are priced alike', () => {
    const d = difference(wall(layer('wall.x', 2)), wall(layer('wall.x', 2)), 100)
    expect(d.madeOf[0].same).toBe(true)
  })
  it('once one option has an own price the row is not the same, and shows the difference', () => {
    const d = difference(wall(layer('wall.x', 3.5)), wall(layer('wall.x', 2)), 100)
    expect(d.madeOf[0].same).toBe(false)
    expect(d.madeOf[0].unitDifference).toBeCloseTo(1.5, 10)
    expect(d.madeOf[0].difference).toBeCloseTo(150, 8)
  })
})
