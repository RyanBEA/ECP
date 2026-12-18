// Focus at each hand-off between views, costing only once every question is answered, the own-price editor's
// per-unit material and labour, and a made-of row only in the baseline named by the baseline's name.
import React, { useState } from 'react'
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import CostTab from './CostTab'
import Result from './Result'
import { money2, perUnit } from './format'
import { answer } from '../../costTab/houseAnswers'
import * as costing from '../../costing/index.js'

vi.mock('../../costing/index.js', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, costHouse: vi.fn() }
})

const ALL = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'typicalTier2' }
let record
beforeAll(async () => {
  const real = await vi.importActual('../../costing/index.js')
  const { INPUTS } = await import('./costFixtures')
  record = await real.costHouse(INPUTS.worked)
})
const settle = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(400) }) }

function Harness({ start }) {
  const [answers, setAnswers] = useState(start)
  return <CostTab answers={answers} onAnswer={(f, v) => setAnswers((a) => answer(a, f, v))} />
}
const choose = (q, name) => fireEvent.click(within(screen.getByTestId(`question-${q}`)).getByRole('button', { name }))

beforeEach(() => { vi.useFakeTimers(); costing.costHouse.mockReset(); costing.costHouse.mockResolvedValue(record) })
afterEach(() => vi.useRealTimers())

describe('costing runs only when every question is answered', () => {
  it('with the heat pump unanswered nothing is costed; answering it costs, without the heat pump', async () => {
    render(<Harness start={{ ...ALL, heatPump: undefined }} />)
    await settle()
    expect(costing.costHouse).not.toHaveBeenCalled()
    choose('heatPump', 'Yes')
    await settle()
    expect(costing.costHouse).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(costing.costHouse.mock.calls[0][0])).not.toMatch(/heatPump|"yes"/)
  })
})

describe('focus at each hand-off', () => {
  it('answering the last question folds the questions and moves focus to Change', async () => {
    render(<Harness start={{ ...ALL, baselineId: undefined }} />)
    const last = within(screen.getByTestId('question-baselineId')).getByRole('button', { name: 'Typical Tier 2' })
    last.focus()
    fireEvent.click(last)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Change' }))
  })

  it('Change moves focus to the first question; Done moves it back to Change', async () => {
    render(<Harness start={ALL} />)
    await settle()
    // A returning builder lands on the folded line without focus being taken.
    expect(document.activeElement).toBe(document.body)
    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    expect(document.activeElement).toBe(within(screen.getByTestId('question-houseType')).getByRole('button', { name: 'Single detached' }))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Change' }))
  })
})

describe('the own-price editor', () => {
  it('shows each split item\'s per-unit material and labour in use, to the cent, beside the price we found', () => {
    render(<Result record={record} ownPrices={[]} onOwnPricesChange={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Above-ground walls/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    const rows = screen.getByTestId('own-prices').querySelectorAll('.cost-own-row')
    const prices = record.display.detail.aboveGroundWalls.prices
    expect(rows).toHaveLength(prices.length)
    const split = prices.filter((p) => p.material !== undefined && !p.perInch)
    expect(split.length).toBeGreaterThan(0)
    prices.forEach((p, n) => {
      if (p.material === undefined || p.perInch) return
      const text = rows[n].textContent
      expect(text).toContain(`Price we found: ${money2(p.returned)}${perUnit(p.returned.unit)}`)
      expect(text).toContain(`Material ${money2(p.material)}${perUnit(p.material.unit)}`)
      expect(text).toContain(`Labour ${money2(p.labour)}${perUnit(p.labour.unit)}`)
    })
  })
})

describe('a made-of row only in one house', () => {
  it('names the baseline by its name, not "the baseline"', () => {
    render(<Result record={record} ownPrices={[]} onOwnPricesChange={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Water heating/ }))
    const detail = screen.getByTestId('category-detail')
    expect(within(detail).getAllByText(/only in Typical Tier 2/).length).toBeGreaterThan(0)
    expect(detail.textContent).not.toMatch(/the baseline/)
  })
})
