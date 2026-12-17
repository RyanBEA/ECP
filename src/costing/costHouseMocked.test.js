// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../costSystem/index.js', async (importOriginal) => ({
  ...(await importOriginal()),
  getUnitCosts: vi.fn(),
}))

const { getUnitCosts, CostSystemUnreachableError: ClientError } = await import('../costSystem/index.js')
const actual = await vi.importActual('../costSystem/index.js')
const { CostSystemUnreachableError } = await import('./index.js')
const { costResolvedHouse } = await import('./engine.js')

const design = {
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
}
// Piece 1's worked house as a resolved house (see costHouse.test.js).
const resolved = {
  houseType: 'singleDetached',
  house: {
    id: 'worked', frontageFt: 33, depthFt: 30, storeyHeightFt: 9, rimJoistHeightFt: 1, basementWallHeightFt: 8,
    partyWalls: 0, exteriorDoors: 2, bedrooms: 3, tankSizeGal: 50, floorAreaSqFt: 1980,
  },
  windowsFraction: 0.17, foundation: 'basement', rimJoistCount: 2,
}
const costHouse = (input) => costResolvedHouse(resolved, input)
const input = {
  designPicks: { aboveGroundWalls: { kind: 'built', wall: design } },
  baselineId: 'typicalTier2',
}

beforeEach(() => {
  getUnitCosts.mockReset()
})

describe('with a controlled cost system', () => {
  it('a "no estimate" answer leaves that house not costed, with the item in the reason', async () => {
    getUnitCosts.mockImplementation(async (items) => {
      const real = await actual.getUnitCosts(items)
      const i = items.findIndex((it) => it.itemId === 'wall.strapping.1x3_16oc')
      if (i === -1) return real
      const entries = real.entries.map((e, k) => (k === i ? { noEstimate: true, derivation: 'nothing tried matched' } : e))
      return { ...real, entries }
    })
    const r = await costHouse(input)
    const d = r.houses.design.aboveGroundWalls
    expect(d.status).toBe('notCosted')
    expect(d.reason).toContain('wall.strapping.1x3_16oc')
    expect(d.layers).toBeUndefined()
    expect(d.cost).toBeUndefined()
    expect(r.houses.baseline.aboveGroundWalls.status).toBe('costed')
    expect(r.differences.aboveGroundWalls).toBeNull()
    expect(r.differences.house.exact.value).toBe(0)
    expect(r.differences.house.display.value).toBe(0)
  })

  it('asks once per category per house with items, design first', async () => {
    getUnitCosts.mockImplementation((items) => actual.getUnitCosts(items))
    await costHouse(input)
    // Walls, then below-grade walls, windows and doors, ventilation and water heating, design then baseline each
    // (Typical Tier 2 is untested, so airtightness asks nothing).
    expect(getUnitCosts).toHaveBeenCalledTimes(10)
    expect(getUnitCosts.mock.calls[0][0].some((it) => it.itemId === 'wall.continuous_insulation.xps_iv_2in')).toBe(true)
    expect(getUnitCosts.mock.calls[1][0].some((it) => it.itemId === 'wall.continuous_insulation.xps_iv_1in')).toBe(true)
  })

  it('an unreachable cost system rejects with CostSystemUnreachableError, untouched', async () => {
    const error = new ClientError(new Error('network down'))
    getUnitCosts.mockRejectedValue(error)
    await expect(costHouse(input)).rejects.toBe(error)
    await expect(costHouse(input)).rejects.toBeInstanceOf(CostSystemUnreachableError)
  })
})
