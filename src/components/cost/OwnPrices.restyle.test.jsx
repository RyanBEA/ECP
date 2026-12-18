import React from 'react'
import { describe, it, expect, beforeAll } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import Result from './Result'
import { recordOf } from './costFixtures'

const records = {}
beforeAll(async () => {
  for (const name of ['worked', 'mini']) records[name] = await recordOf(name)
})
const open = (record, label, props = {}) => {
  const view = render(<Result record={record} ownPrices={[]} onOwnPricesChange={() => {}} {...props} />)
  fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }))
  return view
}
const editor = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
  return screen.getByTestId('own-prices')
}

describe('the own-price editor, restyled', () => {
  it('the editor is a lavender panel headed "Your prices" with a pencil', () => {
    open(records.worked, 'Above-ground walls')
    const panel = editor()
    expect(panel.classList.contains('cost-own-panel')).toBe(true)
    const title = panel.querySelector('.cost-own-title')
    expect(title.textContent).toBe('Your prices')
    expect(title.querySelector('svg')).not.toBeNull()
  })

  it('each item is one row: name and house, then its fields, then the price found', () => {
    open(records.worked, 'Above-ground walls')
    const row = editor().querySelector('.cost-own-row')
    const kids = [...row.children]
    expect(kids[0].classList.contains('cost-own-head')).toBe(true)
    expect(kids[1].classList.contains('cost-own-fields')).toBe(true)
    expect(kids[2].classList.contains('cost-own-found')).toBe(true)
    expect(kids[2].textContent).toMatch(/Price we found/)
  })

  it('items with a typed price come first, the rest keep the record\'s order', () => {
    const r = JSON.parse(JSON.stringify(records.worked))
    const prices = r.display.detail.aboveGroundWalls.prices
    prices.find((p) => p.description.startsWith('7/16')).own = { value: { total: 1 } }
    prices.find((p) => p.description === 'XPS 1"').own = { value: { total: 1 } }
    open(r, 'Above-ground walls')
    const names = [...editor().querySelectorAll('.cost-own-desc')].map((n) => n.textContent)
    expect(names).toEqual(['7/16" (11 mm) OSB', 'XPS 1"', 'Vinyl/Metal Siding (hollow-backed)', '1x3 strapping', 'XPS 2"',
      '2x6 studs at 16 in', 'Fiberglass Batt 2x6 R24', '1/2 in drywall'])
  })

  it('the "your price" tag has a pencil and only the first tag in a category carries the (?)', () => {
    open(records.mini, 'Windows and doors', { ownPrices: [{ option: 'x', total: 1, unit: '$', typedOn: 'd' }] })
    const detail = screen.getByTestId('category-detail')
    const tags = [...detail.querySelectorAll('.cost-your-price')].filter((t) => !t.closest('.cost-totals-written'))
    expect(tags.length).toBeGreaterThan(1)
    tags.forEach((t) => expect(t.querySelector('svg')).not.toBeNull())
    // the phone's written subtraction draws the totals a second time and keeps its own first (?)
    const written = detail.querySelector('.cost-totals-written')
    expect([...detail.querySelectorAll('[data-tip="yourPrice"]')].filter((t) => !written.contains(t))).toHaveLength(1)
    expect(tags[0].nextElementSibling?.classList.contains('cost-tip')).toBe(true)
    expect(tags[0].nextElementSibling.querySelector('[data-tip="yourPrice"]')).not.toBeNull()
  })

  it('the own-prices line sits inside the result card under the total, with a pencil, the count in bold, and Reset all at the right', () => {
    const { container } = render(<Result record={records.mini} ownPrices={[]} onOwnPricesChange={() => {}} />)
    const card = container.querySelector('.cost-breakdown')
    const line = card.querySelector('.cost-own-line')
    expect(line).not.toBeNull()
    expect(line.previousElementSibling.getAttribute('data-testid')).toBe('cost-total')
    expect(line.querySelector('svg')).not.toBeNull()
    expect(line.querySelector('b').textContent).toBe('2')
    expect(within(line).getByText('Kept in this browser')).toBeTruthy()
    const reset = within(line).getByRole('button', { name: 'Reset all' })
    expect(line.lastElementChild).toBe(reset)
  })
})
