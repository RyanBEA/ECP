// @vitest-environment node
// A water heater part the cost system has no estimate for counts as $0; its made-of row says so.
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../costSystem/index.js', async (importOriginal) => ({ ...(await importOriginal()), getUnitCosts: vi.fn() }))
const { getUnitCosts } = await import('../../costSystem/index.js')
const actual = await vi.importActual('../../costSystem/index.js')
const { costResolvedHouse } = await import('../engine.js')

const resolved = {
  houseType: 'singleDetached',
  house: {
    id: 'worked', frontageFt: 33, depthFt: 30, storeyHeightFt: 9, rimJoistHeightFt: 1, basementWallHeightFt: 8,
    partyWalls: 0, exteriorDoors: 2, bedrooms: 3, tankSizeGal: 50, floorAreaSqFt: 1980,
  },
  windowsFraction: 0.17, foundation: 'basement', rimJoistCount: 2,
}

describe('a part with no estimate in the display', () => {
  it('is a made-of row marked noEstimate; a real part priced at $150 is not', async () => {
    getUnitCosts.mockImplementation(async (items) => {
      const real = await actual.getUnitCosts(items)
      const entries = real.entries.map((e, k) => (items[k].itemId === 'domestic_hot_water.drain.condensate' ? { noEstimate: true, derivation: 'none' } : e))
      return { ...real, entries }
    })
    const r = await costResolvedHouse(resolved, { baselineId: 'typicalTier2', designPicks: { waterHeating: { type: 'dhwGas|0.92' } } })
    expect(r.houses.design.waterHeating.status).toBe('costed')
    const rows = r.display.detail.waterHeating.madeOf.rows
    const drain = rows.find((x) => x.slot === 'condensateDrain')
    expect(drain).toMatchObject({ noEstimate: true, onlyIn: 'design' })
    expect(drain.difference.value).toBe(0)
    const receptacle = rows.find((x) => x.slot === 'receptacle120v')
    expect(receptacle.noEstimate).toBeUndefined()
    expect(rows.filter((x) => x.noEstimate).map((x) => x.slot)).toEqual(['condensateDrain'])
  })
})
