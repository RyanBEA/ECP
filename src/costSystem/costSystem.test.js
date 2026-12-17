// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { getUnitCosts } from './index.js'
import { send } from './transport.js'

vi.mock('./transport.js', async (importOriginal) => {
  const actual = await importOriginal()
  return { send: vi.fn(actual.send) }
})

const STUD = 'wall.framing.stud_2x6_16oc'
const WINDOW = 'window.window_unit.double_vinyl'
const DOOR = 'door.door_type.steel_polystyrene_core'
const W = 'per_sqft_wall'
const SIDING = 'wall.cladding.vinyl_siding'
const CELLULOSE = 'wall.cavity_insulation.blown_cellulose_r3_6_per_in'
const ABSENT = 'wall.cladding.not_in_the_table'

beforeEach(() => {
  vi.mocked(send).mockClear()
})

describe('getUnitCosts', () => {
  it('builds the request from settings (region CA-NS, year 2026, construction_context new_construction) and takes each target\'s takeoff_unit from its item', async () => {
    const { request } = await getUnitCosts([
      { itemId: STUD, takeoffUnit: W },
      { itemId: SIDING, takeoffUnit: W },
      { itemId: WINDOW, takeoffUnit: 'per_sqft_window' },
      { itemId: DOOR, takeoffUnit: 'per_opening' },
    ])

    expect(request).toEqual({
      region: 'CA-NS',
      year: 2026,
      construction_context: 'new_construction',
      targets: [
        { target_id: STUD, takeoff_unit: 'per_sqft_wall' },
        { target_id: SIDING, takeoff_unit: 'per_sqft_wall' },
        { target_id: WINDOW, takeoff_unit: 'per_sqft_window' },
        { target_id: DOOR, takeoff_unit: 'per_opening' },
      ],
    })
  })

  it('passes context through only where the item has one', async () => {
    const { request } = await getUnitCosts([
      { itemId: CELLULOSE, takeoffUnit: W, context: { installed_depth_in: 9.25 } },
      { itemId: SIDING, takeoffUnit: W },
    ])

    expect(request.targets[0].context).toEqual({ installed_depth_in: 9.25 })
    expect(request.targets[1]).not.toHaveProperty('context')
  })

  it('entries align with items, including two identical itemIds', async () => {
    const { request, response, entries } = await getUnitCosts([
      { itemId: STUD, takeoffUnit: W },
      { itemId: SIDING, takeoffUnit: W },
      { itemId: STUD, takeoffUnit: W },
    ])

    expect(request.targets.map((t) => t.target_id)).toEqual([STUD, SIDING, STUD])
    expect(entries).toHaveLength(3)
    expect(entries[0].target_id).toBe(STUD)
    expect(entries[1].target_id).toBe(SIDING)
    expect(entries[2].target_id).toBe(STUD)
    expect(entries[0]).toEqual(response.estimates[0])
    expect(entries[2]).toEqual(response.estimates[2])
  })

  it('a no_estimate entry becomes { noEstimate: true, derivation }', async () => {
    const { response, entries } = await getUnitCosts([{ itemId: ABSENT, takeoffUnit: W }])

    expect(response.estimates[0].no_estimate).toBe(true)
    expect(entries[0]).toEqual({
      noEstimate: true,
      derivation: response.estimates[0].derivation,
    })
  })

  it('request and response are returned verbatim (deep-equal to what transport saw)', async () => {
    const { request, response } = await getUnitCosts([{ itemId: STUD, takeoffUnit: W }, { itemId: ABSENT, takeoffUnit: W }])

    expect(vi.mocked(send)).toHaveBeenCalledTimes(1)
    expect(vi.mocked(send).mock.calls[0][0]).toEqual(request)
    expect(await vi.mocked(send).mock.results[0].value).toEqual(response)
  })

  it('resolves to an empty result without calling the transport when items is empty', async () => {
    const result = await getUnitCosts([])

    expect(result).toEqual({ request: null, response: null, entries: [] })
    expect(vi.mocked(send)).not.toHaveBeenCalled()
  })

  it('rejects with a plain Error when the response does not have one estimate per target', async () => {
    vi.mocked(send).mockResolvedValueOnce({ estimates: [] })

    const failure = getUnitCosts([{ itemId: STUD, takeoffUnit: W }])

    await expect(failure).rejects.toThrow(Error)
    await expect(failure).rejects.not.toHaveProperty('name', 'CostSystemUnreachableError')
    await expect(failure).rejects.toThrow(/one estimate per target/)
  })
})
