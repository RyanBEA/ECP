import React, { useState } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import CostTab from './CostTab'
import * as costing from '../../costing/index.js'

vi.mock('../../costing/index.js', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, costHouse: vi.fn(real.costHouse) }
})

const answers = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'typicalTier2' }
const picks = { aboveGroundWalls: null, belowGradeWalls: null, windowsDoors: { u: 1.22 }, airtightness: null, ventilation: { sre: 75 }, waterHeating: null }
const settle = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(400) }) }

function Harness() {
  const [own, setOwn] = useState([])
  return <CostTab answers={answers} designPicks={picks} ownPrices={own} onOwnPricesChange={setOwn} onResetOwnPrices={() => setOwn([])} />
}

beforeEach(() => { vi.useFakeTimers(); costing.costHouse.mockClear() })
afterEach(() => vi.useRealTimers())

describe('the Cost tab result', () => {
  it('shows the real result once costed', async () => {
    render(<Harness />)
    await settle()
    expect(screen.getByText(/more than Typical Tier 2/)).toBeTruthy()
    expect(screen.getByText('Where the difference comes from')).toBeTruthy()
  })

  it('costs again with a typed own price, shows it as yours, and Reset all clears it', async () => {
    render(<Harness />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: /Ventilation/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    fireEvent.change(within(screen.getByTestId('own-prices')).getAllByLabelText(/HRV.* total/i)[0], { target: { value: '4200' } })
    await settle()
    const last = costing.costHouse.mock.calls.at(-1)[0]
    expect(last.ownPrices).toHaveLength(1)
    expect(last.ownPrices[0]).toMatchObject({ total: 4200 })
    expect(screen.getByText('1 of your own prices in use')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Reset all' }))
    await settle()
    expect(costing.costHouse.mock.calls.at(-1)[0].ownPrices).toEqual([])
    expect(screen.queryByText(/of your own prices in use/)).toBeNull()
  })

  it('dims the figures while a newer costing waits', async () => {
    const { container } = render(<Harness />)
    await settle()
    fireEvent.click(screen.getByRole('button', { name: /Ventilation/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    fireEvent.change(within(screen.getByTestId('own-prices')).getAllByLabelText(/HRV.* total/i)[0], { target: { value: '4300' } })
    expect(container.querySelector('.cost-result-stale')).toBeTruthy()
  })

  it('does not say the questions are unanswered while the first costing waits, and says it politely', async () => {
    costing.costHouse.mockImplementation(() => new Promise(() => {}))
    render(<Harness />)
    await settle()
    expect(screen.queryByText(/Shows here once all/)).toBeNull()
    expect(screen.getByText('Working out the comparison.').getAttribute('aria-live')).toBe('polite')
  })
})
