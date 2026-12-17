import React from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import CostTab from './CostTab'
import * as costing from '../../costing/index.js'

vi.mock('../../costing/index.js', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, costHouse: vi.fn() }
})

const answers = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'b1' }
const record = { display: { headline: { sign: 'more', figure: { value: 5000 } } } }
const settle = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(300) }) }

beforeEach(() => { vi.useFakeTimers(); costing.costHouse.mockReset() })
afterEach(() => vi.useRealTimers())

describe('the Cost tab flow', () => {
  it('shows the placeholder and costs nothing while a question is unanswered', async () => {
    render(<CostTab answers={{ ...answers, baselineId: undefined }} />)
    await settle()
    expect(screen.getByText('Your cost comparison')).toBeTruthy()
    expect(costing.costHouse).not.toHaveBeenCalled()
  })

  it('shows the headline once costed, without the heat pump answer reaching costHouse', async () => {
    costing.costHouse.mockResolvedValue(record)
    render(<CostTab answers={answers} />)
    await settle()
    expect(screen.getByTestId('cost-result').textContent).toBe('more 5000')
    expect(JSON.stringify(costing.costHouse.mock.calls[0][0])).not.toMatch(/heatPump|"no"/)
  })

  it('shows the unavailable words and Try again, and Try again costs again', async () => {
    costing.costHouse.mockRejectedValueOnce(new costing.CostSystemUnreachableError())
    render(<CostTab answers={answers} />)
    await settle()
    expect(screen.getByText(/Prices are temporarily unavailable\. Your points are not affected\./)).toBeTruthy()
    costing.costHouse.mockResolvedValueOnce(record)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await settle()
    expect(screen.getByTestId('cost-result')).toBeTruthy()
  })

  it('does not cost while the tab is not showing', async () => {
    render(<CostTab answers={answers} active={false} />)
    await settle()
    expect(costing.costHouse).not.toHaveBeenCalled()
  })
})
