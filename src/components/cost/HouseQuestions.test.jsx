import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import App from '../../App'
import FoldedHouse from './FoldedHouse'
import * as costing from '../../costing/index.js'

vi.mock('../../costing/index.js', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, costHouse: vi.fn(async () => { throw new Error('costHouse is not called by the house questions') }) }
})

beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
  costing.costHouse.mockClear()
})

const open = () => {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
}
const row = (label) => screen.getByTestId(`question-${label}`)
const choose = (question, name) => fireEvent.click(within(row(question)).getByRole('button', { name }))
const answerHouse = () => {
  choose('houseType', 'Single detached')
  choose('storeys', 'Two')
  choose('sizeBand', 'Under 2,000 sq ft')
  choose('windowsBand', 'Typical')
  choose('foundation', 'Basement')
}
const answerAll = () => {
  answerHouse()
  choose('heatPump', 'No')
  choose('baselineId', 'Typical Tier 2')
}

describe('the house questions', () => {
  it('has three numbered boxes and nothing pre-selected', () => {
    open()
    const panel = document.getElementById('cost-panel')
    const titles = [...panel.querySelectorAll('.field-group-title')].map((e) => e.textContent)
    expect(titles).toEqual(['House', 'Heating', 'Compared with'])
    expect(panel.querySelectorAll('[aria-pressed="true"]').length).toBe(0)
    expect(panel.querySelectorAll('[data-answered="true"]').length).toBe(0)
    expect(within(row('heatPump')).getByText("Doesn't change the costs on this tab.")).toBeTruthy()
  })

  it('marks the first unanswered question Next, and moves it on as answers come in any order', () => {
    open()
    expect(within(row('houseType')).getByText('Next')).toBeTruthy()
    choose('foundation', 'Slab')
    expect(row('foundation').getAttribute('data-answered')).toBe('true')
    expect(within(row('houseType')).getByText('Next')).toBeTruthy()
    choose('houseType', 'Row end or semi')
    expect(within(row('houseType')).queryByText('Next')).toBeNull()
    expect(within(row('storeys')).getByText('Next')).toBeTruthy()
    expect(document.querySelectorAll('.cost-q-next').length).toBe(1)
  })

  it('lists what Typical Tier 2 includes, with the answers so far', () => {
    open()
    const list = screen.getByText('What Typical Tier 2 includes').closest('details')
    expect(within(list).getByText('Above-ground walls')).toBeTruthy()
    expect(within(list).getByText('Water heating')).toBeTruthy()
    const before = list.textContent
    choose('foundation', 'Slab')
    expect(screen.getByText('What Typical Tier 2 includes').closest('details').textContent).not.toBe(before)
  })

  it('shows the dashed placeholder with the unanswered questions as links, until all are answered', () => {
    open()
    const placeholder = document.querySelector('.cost-placeholder')
    expect(within(placeholder).getByText('Your cost comparison')).toBeTruthy()
    expect(within(placeholder).getAllByRole('link').length).toBe(7)
    choose('foundation', 'Slab')
    expect(within(document.querySelector('.cost-placeholder')).getAllByRole('link').length).toBe(6)
    answerAll()
    expect(document.querySelector('.cost-placeholder')).toBeNull()
  })

  it('a mini-home fixes storeys, size and foundation; another type clears them and the placeholder returns', () => {
    open()
    choose('houseType', 'Mini-home')
    for (const q of ['storeys', 'sizeBand', 'foundation']) {
      expect(row(q).getAttribute('data-answered')).toBe('true')
      expect(row(q).getAttribute('data-fixed')).toBe('true')
      for (const b of within(within(row(q)).getByRole('group')).getAllByRole('button')) expect(b.disabled).toBe(true)
    }
    choose('windowsBand', 'More')
    choose('heatPump', 'Yes')
    choose('baselineId', 'Code minimum')
    expect(document.querySelector('.cost-folded')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    choose('houseType', 'Single detached')
    for (const q of ['storeys', 'sizeBand', 'foundation']) expect(row(q).getAttribute('data-answered')).toBe('false')
    expect(row('windowsBand').getAttribute('data-answered')).toBe('true')
    expect(document.querySelector('.cost-folded')).toBeNull()
    expect(document.querySelector('.cost-placeholder')).not.toBeNull()
  })

  it('folds when the last answer is given, and Change reopens with the answers kept', () => {
    open()
    answerAll()
    const folded = document.querySelector('.cost-folded')
    expect(folded.textContent).toContain('Single detached · Two storeys · Under 2,000 sq ft · Typical windows · Basement · No heat pump · Compared with Typical Tier 2')
    expect(document.querySelector('.cost-questions')).toBeNull()
    fireEvent.click(within(folded).getByRole('button', { name: 'Change' }))
    expect(document.querySelector('.cost-folded')).toBeNull()
    expect(within(row('storeys')).getByRole('button', { name: 'Two' }).getAttribute('aria-pressed')).toBe('true')
    expect(within(row('heatPump')).getByRole('button', { name: 'No' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(document.querySelector('.cost-folded')).not.toBeNull()
  })

  it('never asks costing anything while only questions are answered, heat pump included', () => {
    open()
    answerAll()
    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    choose('heatPump', 'Yes')
    expect(costing.costHouse).not.toHaveBeenCalled()
  })
})

describe('FoldedHouse', () => {
  it('shows a check, the summary and Change', () => {
    const onChange = vi.fn()
    render(<FoldedHouse summary="Row end · 1 storey" onChange={onChange} />)
    expect(screen.getByText('Row end · 1 storey')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Change' }))
    expect(onChange).toHaveBeenCalled()
  })
})
