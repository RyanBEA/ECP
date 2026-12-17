// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import { getUnitCosts, CostSystemUnreachableError } from './index.js'
import { send } from './transport.js'

vi.mock('./transport.js', () => ({ send: vi.fn() }))

const STUD = 'wall.framing.stud_2x6_16oc'

describe('getUnitCosts when the cost system cannot be reached', () => {
  it('when transport rejects, getUnitCosts rejects with CostSystemUnreachableError', async () => {
    const original = new Error('connection refused')
    vi.mocked(send).mockRejectedValueOnce(original)

    const failure = getUnitCosts([{ itemId: STUD, takeoffUnit: 'per_sqft_wall' }])

    await expect(failure).rejects.toBeInstanceOf(CostSystemUnreachableError)
    await expect(failure).rejects.toHaveProperty('name', 'CostSystemUnreachableError')
    await expect(failure).rejects.toHaveProperty('cause', original)
  })

  it('when transport throws synchronously, getUnitCosts still rejects with CostSystemUnreachableError', async () => {
    const original = new Error('socket closed')
    vi.mocked(send).mockImplementationOnce(() => {
      throw original
    })

    const failure = getUnitCosts([{ itemId: STUD, takeoffUnit: 'per_sqft_wall' }])

    await expect(failure).rejects.toBeInstanceOf(CostSystemUnreachableError)
    await expect(failure).rejects.toHaveProperty('cause', original)
  })
})
