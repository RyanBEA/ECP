import React from 'react'
import { describe, it, expect, beforeEach, afterEach, beforeAll, vi } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import CostTab from './CostTab'
import * as costing from '../../costing/index.js'

vi.mock('../../costing/index.js', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, costHouse: vi.fn() }
})

const answers = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'typicalTier2' }
let record
beforeAll(async () => {
  const real = await vi.importActual('../../costing/index.js')
  const { INPUTS } = await import('./costFixtures')
  record = await real.costHouse(INPUTS.worked)
})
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
    expect(screen.getByText('+$22,500 more than Typical Tier 2')).toBeTruthy()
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

  it('shows the placeholder, not 0 to go, while the first costing waits', async () => {
    costing.costHouse.mockImplementation(() => new Promise(() => {}))
    render(<CostTab answers={answers} />)
    await settle()
    expect(screen.getByText('Your cost comparison')).toBeTruthy()
    expect(screen.queryByText(/to go/)).toBeNull()
  })

  it('does not cost while the tab is not showing', async () => {
    render(<CostTab answers={answers} active={false} />)
    await settle()
    expect(costing.costHouse).not.toHaveBeenCalled()
  })
})

import App from '../../App'
describe('an error in costing', () => {
  it('leaves the Points tab rendered and shows a neutral line on Cost', async () => {
    window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
    costing.costHouse.mockRejectedValue(new costing.InvalidHouseDetailsError('no such house'))
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    const choose = (q, name) => fireEvent.click(within(screen.getByTestId(`question-${q}`)).getByRole('button', { name }))
    choose('houseType', 'Single detached'); choose('storeys', 'Two'); choose('sizeBand', 'Under 2,000 sq ft')
    choose('windowsBand', 'Typical'); choose('foundation', 'Basement'); choose('heatPump', 'No'); choose('baselineId', 'Typical Tier 2')
    await settle()
    spy.mockRestore()
    expect(screen.getByText('The cost comparison could not be shown. Your points are not affected.')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: /Points/ }))
    expect(screen.getByRole('tab', { name: /Points/ }).getAttribute('aria-selected')).toBe('true')
  })
})
