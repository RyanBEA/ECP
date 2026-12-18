// @vitest-environment node
// An own price on an item the cost system has no estimate for is used, on a wall layer as on any other item,
// and the record shows the returned figure as none beside the own price used.
import { describe, it, expect, vi } from 'vitest'

vi.mock('../costSystem/index.js', async (importOriginal) => ({ ...(await importOriginal()), getUnitCosts: vi.fn() }))
const { getUnitCosts } = await import('../costSystem/index.js')
const actual = await vi.importActual('../costSystem/index.js')
const { costHouse } = await import('./index.js')
const { INPUTS } = await import('./exampleInputs.js')

const noEstimateFor = (itemId) => async (items) => {
  const real = await actual.getUnitCosts(items)
  return { ...real, entries: real.entries.map((e, k) => (items[k].itemId === itemId ? { noEstimate: true, derivation: 'none' } : e)) }
}

describe('an own price where the cost system has no estimate', () => {
  it('costs a wall layer with the own price', async () => {
    getUnitCosts.mockImplementation(noEstimateFor('wall.cladding.vinyl_siding'))
    const own = [{ option: 'aboveGroundWalls.cladding.vinyl_siding', total: 4, unit: '$/sqft' }]
    const r = await costHouse({ ...INPUTS.worked, ownPrices: own })
    for (const house of ['design', 'baseline']) {
      const walls = r.houses[house].aboveGroundWalls
      expect(walls.status).toBe('costed')
      const cladding = walls.layers.find((l) => l.slot === 'cladding')
      expect(cladding.unitCost.returned).toBeNull()
      expect(cladding.unitCost.own.value).toMatchObject({ total: 4 })
      expect(cladding.unitCost.used).toMatchObject({ value: 4, kind: 'user' })
      expect(cladding.cost.value).toBeCloseTo(4 * r.quantities.opaqueWallAreaSqFt.value, 8)
    }
    expect(r.differences.aboveGroundWalls).not.toBeNull()
  })

  it('costs a windows item with the own price, the same way', async () => {
    getUnitCosts.mockImplementation((items) => actual.getUnitCosts(items))
    const win = (await costHouse(INPUTS.worked)).houses.design.windowsDoors
    getUnitCosts.mockImplementation(noEstimateFor(win.items.find((l) => l.slot === 'windows').item.value.itemId))
    const unpriced = await costHouse(INPUTS.worked)
    expect(unpriced.houses.design.windowsDoors.status).toBe('notCosted')
    const line = win.items.find((l) => l.slot === 'windows')
    const r = await costHouse({ ...INPUTS.worked, ownPrices: [{ option: line.from.value, context: line.item.value.context, total: 60, unit: '$/sqft' }] })
    const priced = r.houses.design.windowsDoors.items.find((l) => l.slot === 'windows')
    expect(r.houses.design.windowsDoors.status).toBe('costed')
    expect(priced.unitCost.returned).toBeNull()
    expect(priced.unitCost.used).toMatchObject({ value: 60, kind: 'user' })
  })

  it('without an own price, a wall layer with no estimate leaves the wall not costed', async () => {
    getUnitCosts.mockImplementation(noEstimateFor('wall.cladding.vinyl_siding'))
    const r = await costHouse(INPUTS.worked)
    expect(r.houses.design.aboveGroundWalls.status).toBe('notCosted')
  })
})
