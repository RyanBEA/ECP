import React from 'react'
import { describe, it, expect, vi, beforeAll } from 'vitest'
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react'
import Result from './Result'
import { recordOf } from './costFixtures'
import { money, money2 } from './format'

const records = {}
beforeAll(async () => {
  for (const name of ['worked', 'slab', 'zero', 'mini']) records[name] = await recordOf(name)
})
const show = (name, props = {}) => render(<Result record={records[name]} ownPrices={[]} onOwnPricesChange={() => {}} {...props} />)
const row = (name) => screen.getByRole('button', { name: new RegExp(name) })
const group = (label) => screen.getByRole('region', { name: label })

describe('the answer block', () => {
  it('reads more with a plus, the base in words and the two standing lines', () => {
    show('worked')
    expect(screen.getByText('+$22,500 more than Typical Tier 2')).toBeTruthy()
    expect(screen.getByText('Before HST. An estimate for comparing options, not a quote.')).toBeTruthy()
    expect(screen.getByText("Based on the 6 things you've picked on the Points tab; anything not picked is taken as the same as Typical Tier 2.")).toBeTruthy()
  })
  it('reads $0 with its two lines when nothing is picked', () => {
    show('zero')
    expect(screen.getByText('$0: the same as Code minimum')).toBeTruthy()
    expect(screen.getByText('Pick options on the Points tab to see what they change')).toBeTruthy()
  })
  it('reads a decrease with a minus and the word less', () => {
    const r = JSON.parse(JSON.stringify(records.mini))
    r.display.headline.sign = 'less'
    r.display.headline.signWord.value = 'less'
    r.display.headline.figure.value = -500
    show('mini', { record: r })
    expect(screen.getByText('\u2212$500 less than Typical Tier 2')).toBeTruthy()
  })
})

describe('where the difference comes from', () => {
  it('lists the picked, costed categories as display orders them, with their figures', () => {
    show('worked')
    const names = within(group('Where the difference comes from')).getAllByRole('button').map((b) => b.querySelector('.cost-cat-name').textContent)
    expect(names).toEqual(['Windows and doors', 'Above-ground walls', 'Water heating', 'Airtightness', 'Below-grade walls', 'Ventilation'])
    expect(within(row('Windows and doors')).getByText('+$10,000')).toBeTruthy()
  })
  it('draws a filled share bar, a hollow one for a decrease and none for the same', () => {
    show('mini')
    expect(row('Airtightness').querySelector('.cost-bar:not(.cost-bar-hollow)')).toBeTruthy()
    expect(row('Windows and doors').querySelector('.cost-bar-hollow')).toBeTruthy()
    expect(within(row('Windows and doors')).getByText('\u2212$500')).toBeTruthy()
    expect(within(row('Windows and doors')).getByText('less')).toBeTruthy()
    expect(row('Above-ground walls').querySelector('.cost-bar')).toBeNull()
  })
  it('groups what is not picked under the baseline, and what is not costed with its reason', () => {
    show('mini')
    expect(within(group('Not picked: the same as Typical Tier 2')).getByText('Water heating')).toBeTruthy()
    const notCosted = group('Not costed')
    expect(within(notCosted).getByText('Heated volume')).toBeTruthy()
    expect(within(notCosted).getByText('earns points; not costed')).toBeTruthy()
    expect(within(notCosted).getByText('No below-grade wall on a vented crawl space')).toBeTruthy()
  })
  it('lists a below-grade pick on a slab under Not costed and does not count it', () => {
    show('slab')
    const notCosted = group('Not costed')
    expect(within(notCosted).getByText('Below-grade walls')).toBeTruthy()
    expect(within(notCosted).getByText('No below-grade wall on a slab')).toBeTruthy()
    const picked = within(group('Where the difference comes from')).getAllByRole('button').map((b) => b.textContent)
    expect(picked.join(' ')).not.toMatch(/Below-grade/)
    expect(screen.getByText(/Based on the 2 things you've picked/)).toBeTruthy()
    expect(screen.getByText('+$5,500 more than Code minimum')).toBeTruthy()
  })
  it('ends with the total', () => {
    show('worked')
    expect(within(screen.getByTestId('cost-total')).getByText('+$22,500')).toBeTruthy()
  })
})

describe('an opened category', () => {
  it('shows both houses, the totals, the quantity line and the material and labour pair', () => {
    show('worked')
    fireEvent.click(row('Above-ground walls'))
    const open = screen.getByTestId('category-detail')
    // Ryan 2026-12-18: follow the mock-up. The two houses sit once, in the open row's head, not again in the detail.
    const head = row('Above-ground walls').closest('li')
    expect(within(head).getByText('Single-stud wood wall, 2x6 R24 Fiberglass Batt, 2" XPS outside')).toBeTruthy()
    expect(within(head).getByText('Single-stud wood wall, 2x6 R24 Fiberglass Batt, 1" XPS outside')).toBeTruthy()
    expect(within(open).queryByText('Single-stud wood wall, 2x6 R24 Fiberglass Batt, 2" XPS outside')).toBeNull()
    expect(within(open).getByText('Totals for this category')).toBeTruthy()
    expect(within(open).getByText('$32,200')).toBeTruthy()
    expect(within(open).getByText('$27,550')).toBeTruthy()
    // The figure shows signed; the sign word is a visually hidden span (Ryan 2026-12-18: follow the mock-up).
    expect(within(open).getByText('+$4,650')).toBeTruthy()
    expect(within(open).getByText('+$4,650').querySelector('.cost-sr-only').textContent.trim()).toBe('more')
    expect(within(open).getByText('2,078 sq ft of wall')).toBeTruthy()
    expect(within(open).getByText('Material')).toBeTruthy()
    expect(within(open).getByText('Labour')).toBeTruthy()
  })
  it('lists what changed with a quiet per-unit figure, and folds what is the same', () => {
    show('worked')
    fireEvent.click(row('Above-ground walls'))
    const open = screen.getByTestId('category-detail')
    expect(within(open).getByText('What changed')).toBeTruthy()
    expect(within(open).getByText('+$1.30/sqft')).toBeTruthy()
    expect(within(open).getByText('+$2,700').querySelector('.cost-sr-only').textContent.trim()).toBe('more')
    expect(within(open).getByText(/5 the same in both houses/)).toBeTruthy()
  })
  it('shows no material and labour pair when the category has only a total', () => {
    show('worked')
    fireEvent.click(row('Airtightness'))
    const open = screen.getByTestId('category-detail')
    expect(within(open).queryByText('Material')).toBeNull()
    expect(within(open).getByText('once per house')).toBeTruthy()
  })
  it('shows what the wall was costed as when a pick is a level only', () => {
    show('mini')
    fireEvent.click(row('Above-ground walls'))
    expect(screen.getByText(/costed as: single-stud wood wall/)).toBeTruthy()
  })
  it('has one category open at a time', () => {
    show('worked')
    fireEvent.click(row('Above-ground walls'))
    fireEvent.click(row('Airtightness'))
    expect(screen.getAllByTestId('category-detail')).toHaveLength(1)
    expect(row('Above-ground walls').getAttribute('aria-expanded')).toBe('false')
    expect(row('Airtightness').getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(row('Airtightness'))
    expect(screen.queryByTestId('category-detail')).toBeNull()
  })
  it('says only that nothing is priced when neither house has anything to price', () => {
    const r = JSON.parse(JSON.stringify(records.worked))
    const d = r.display.detail.airtightness
    d.nothingPriced = true
    d.nothingPricedWords = { value: 'Nothing in this category is priced for either house.', unit: null, kind: 'builtIn' }
    show('worked', { record: r })
    fireEvent.click(row('Airtightness'))
    const open = screen.getByTestId('category-detail')
    expect(within(open).getByText('Nothing in this category is priced for either house.')).toBeTruthy()
    expect(within(open).queryByText('Totals for this category')).toBeNull()
    expect(within(open).queryByText('Use my own prices')).toBeNull()
  })
})

describe('own prices', () => {
  it('marks a price as yours wherever it shows, with the lavender line and Reset all', () => {
    const reset = vi.fn()
    show('mini', { ownPrices: [{ option: 'x', total: 1, unit: '$', typedOn: 'd' }], onResetOwnPrices: reset })
    expect(screen.getByText('2 of your own prices in use')).toBeTruthy()
    expect(screen.getByText('Kept in this browser')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Reset all' }))
    expect(reset).toHaveBeenCalled()
    fireEvent.click(row('Windows and doors'))
    expect(within(screen.getByTestId('category-detail')).getAllByText('your price').length).toBeGreaterThan(0)
  })
  it('shows the line with one price in the singular and not at all with none', () => {
    const r = JSON.parse(JSON.stringify(records.mini))
    r.display.ownPricesInUse.value = 1
    const { unmount } = show('mini', { record: r })
    expect(screen.getByText('1 of your own prices in use')).toBeTruthy()
    unmount()
    show('worked')
    expect(screen.queryByText(/of your own prices in use/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Reset all' })).toBeNull()
  })
  it('lists every item of the category with its unit beside the field, and types a price', () => {
    const change = vi.fn()
    show('worked', { onOwnPricesChange: change })
    fireEvent.click(row('Above-ground walls'))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    const editor = screen.getByTestId('own-prices')
    expect(within(editor).getByText('XPS 2"')).toBeTruthy()
    expect(within(editor).getByText('XPS 1"')).toBeTruthy()
    const material = within(editor).getByRole('textbox', { name: 'XPS 2" Material' })
    expect(document.getElementById(material.getAttribute('aria-describedby')).textContent).toBe('/sqft')
    fireEvent.change(material, { target: { value: '2.5' } })
    expect(change).toHaveBeenCalledTimes(1)
    const next = change.mock.calls[0][0]
    expect(next).toHaveLength(1)
    expect(next[0]).toMatchObject({ option: 'aboveGroundWalls.continuous_insulation.XPS|2"', material: 2.5, unit: '$/sqft' })
    expect(typeof next[0].typedOn).toBe('string')
  })
  it('asks for a total where the category has no split', () => {
    show('worked')
    fireEvent.click(row('Ventilation'))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    const editor = screen.getByTestId('own-prices')
    expect(within(editor).getAllByLabelText(/HRV.* total/i).length).toBeGreaterThan(0)
    expect(within(editor).queryByLabelText(/material/i)).toBeNull()
  })
  it('clears a field when its text is emptied', () => {
    const change = vi.fn()
    const own = [{ option: 'ventilation.75.hrv', context: { sensible_recovery_pct: 75, airflow_ls: 30 }, total: 4200, unit: '$/dwelling unit', typedOn: 'd' }]
    show('mini', { ownPrices: own, onOwnPricesChange: change })
    fireEvent.click(row('Ventilation'))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    const field = within(screen.getByTestId('own-prices')).getByLabelText(/HRV, 75% SRE total/i)
    expect(field.value).toBe('4200')
    fireEvent.change(field, { target: { value: '' } })
    expect(change).toHaveBeenCalledWith([])
  })
})

describe('own price field wording', () => {
  it('says in words that typed text is not a price, and shows plain words for what was found', () => {
    show('mini')
    fireEvent.click(row('Ventilation'))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    const field = screen.getAllByLabelText(/HRV.* total/i)[0]
    fireEvent.change(field, { target: { value: 'abc' } })
    expect(screen.getByText('Type a number of 0 or more')).toBeTruthy()
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getAllByText(/^Price we found: \$/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Cost system/)).toBeNull()
  })
})

describe('while a newer costing is pending', () => {
  it('dims the result', () => {
    const { container } = show('worked', { stale: true })
    expect(container.querySelector('.cost-result-stale')).toBeTruthy()
  })
})

// Review Focus 5: a screen formats and never computes. Every dollar string on screen is one the record's
// display section holds, written the way the screen writes a figure.
describe('every figure on screen is in the record', () => {
  const figuresIn = (node, out = new Set()) => {
    if (Array.isArray(node)) node.forEach((x) => figuresIn(x, out))
    else if (node && typeof node === 'object') {
      const isValue = 'kind' in node && 'value' in node
      if (isValue && typeof node.unit === 'string' && node.unit.startsWith('$')) {
        const numbers = typeof node.value === 'object' && node.value !== null ? Object.values(node.value) : [node.value]
        numbers.filter((n) => typeof n === 'number').forEach((n) => { out.add(money(n)); out.add(money2(n)) })
      }
      Object.values(node).forEach((x) => figuresIn(x, out))
    }
    return out
  }
  const dollars = (text) => text.match(/\$\d[\d,]*(\.\d+)?/g) ?? []

  for (const name of ['worked', 'slab', 'zero', 'mini']) {
    it(`holds for the ${name} house, with every category and its own-price editor opened`, () => {
      const allowed = figuresIn(records[name].display)
      const { container } = show(name)
      const seen = new Set(dollars(container.textContent))
      for (const button of container.querySelectorAll('.cost-cat-row')) {
        fireEvent.click(button)
        const own = screen.queryByRole('button', { name: 'Use my own prices' })
        if (own) fireEvent.click(own)
        dollars(container.textContent).forEach((d) => seen.add(d))
      }
      expect(seen.size).toBeGreaterThan(0)
      const stray = [...seen].filter((d) => !allowed.has(d))
      expect(stray).toEqual([])
      cleanup()
    })
  }
})
