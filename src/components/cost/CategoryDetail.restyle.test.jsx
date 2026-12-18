import React from 'react'
import { describe, it, expect, beforeAll } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import Result from './Result'
import { recordOf } from './costFixtures'

const records = {}
beforeAll(async () => {
  for (const name of ['worked', 'mini']) records[name] = await recordOf(name)
})
const open = (name, label, props = {}) => {
  const view = render(<Result record={records[name]} ownPrices={[]} onOwnPricesChange={() => {}} {...props} />)
  fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }))
  return view
}
const detail = () => screen.getByTestId('category-detail')

describe('an opened category, restyled', () => {
  it('the open row and its detail share one outlined wrapper', () => {
    open('worked', 'Above-ground walls')
    const li = detail().closest('li')
    expect(li.classList.contains('cost-cat-open')).toBe(true)
    expect(li.classList.contains('cost-cat-open-wrap')).toBe(true)
    expect(li.querySelector('dl.cost-cat-spec')).not.toBeNull()
    expect(detail().className).toBe('cost-detail')
  })

  it('the two houses are shown once, in the head, with what a level-only pick was costed as', () => {
    open('mini', 'Above-ground walls')
    expect(detail().querySelector('.cost-houses, .cost-house-line')).toBeNull()
    const spec = detail().closest('li').querySelector('dl.cost-cat-spec')
    expect(spec.textContent).toMatch(/costed as: single-stud wood wall/)
  })

  it('totals are three cells: this design, minus, the baseline, equals, the difference', () => {
    open('worked', 'Above-ground walls')
    const panel = within(detail()).getByRole('region', { name: 'Totals for this category' })
    const cells = panel.querySelectorAll('.cost-sum-cell')
    expect(cells).toHaveLength(3)
    expect(cells[2].classList.contains('cost-sum-diff')).toBe(true)
    expect(cells[0].textContent).toContain('$32,200')
    expect(cells[1].textContent).toContain('$27,550')
    const ops = panel.querySelectorAll('.cost-sum-op')
    expect([...ops].map((o) => o.textContent)).toEqual(['\u2212', '='])
    ops.forEach((o) => expect(o.getAttribute('aria-hidden')).toBe('true'))
    // the figure is shown signed; the word is visually hidden but there for a screen reader
    expect(within(cells[2]).getByText('+$4,650')).toBeTruthy()
    expect(cells[2].querySelector('.cost-sr-only').textContent.trim()).toBe('more')
    expect(cells[2].textContent).toMatch(/\+\$4,650\s+more/)
  })

  it('material and labour are one row at the foot of the totals panel', () => {
    open('worked', 'Above-ground walls')
    const panel = within(detail()).getByRole('region', { name: 'Totals for this category' })
    const split = panel.querySelector('.cost-split-row')
    expect(split).not.toBeNull()
    expect(panel.lastElementChild).toBe(split)
    expect(split.textContent).toMatch(/Material.*\$.*Labour.*\$/)
  })

  it('what changed is a table with Layer, Per unit and Total headers', () => {
    open('worked', 'Above-ground walls')
    const table = within(detail()).getByRole('region', { name: 'What changed' }).querySelector('table')
    const heads = [...table.querySelectorAll('th[scope="col"]')].map((h) => h.textContent)
    expect(heads).toEqual(['Layer', 'Per sq ft', 'Total'])
    const rows = table.querySelectorAll('tbody tr.cost-change-row')
    expect(rows.length).toBeGreaterThan(0)
    rows.forEach((r) => expect(r.querySelector('.cost-unit-diff').textContent).toMatch(/\/sqft$/))
  })

  it('the rate header reads "Per unit" when a row is not priced per square foot', () => {
    open('worked', 'Windows and doors')
    const heads = [...detail().querySelectorAll('th[scope="col"]')].map((h) => h.textContent)
    expect(heads).toEqual(['Layer', 'Per unit', 'Total'])
  })

  it('Ventilation: one row in the table, the reason line, no material and labour row', () => {
    open('worked', 'Ventilation')
    expect(detail().querySelectorAll('tbody tr.cost-change-row')).toHaveLength(1)
    expect(detail().querySelector('.cost-split-row')).toBeNull()
    expect(detail().querySelector('.cost-split-reason').textContent).toMatch(/^Material and labour aren't shown because /)
  })

  it('the same layers fold under one line with a chevron', () => {
    open('worked', 'Above-ground walls')
    const folded = detail().querySelector('details.cost-unchanged')
    expect(folded.querySelector('summary svg')).not.toBeNull()
    expect(folded.querySelector('summary').textContent).toMatch(/^5 layers are the same in both houses$/)
  })

  it('"Use my own prices" is a button with a pencil', () => {
    open('worked', 'Above-ground walls')
    const button = within(detail()).getByRole('button', { name: 'Use my own prices' })
    expect(button.querySelector('svg')).not.toBeNull()
    expect(button.getAttribute('aria-expanded')).toBe('false')
  })
})
