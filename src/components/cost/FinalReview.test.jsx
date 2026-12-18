// Final-review wave: the class collision, the one-line own-price cell, the phone's Difference label, the Compared with row.
import React from 'react'
import { describe, it, expect, beforeAll } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import CostTab from './CostTab'
import Result from './Result'
import { recordOf } from './costFixtures'

const css = readFileSync(join(process.cwd(), 'src/App.css'), 'utf8')
const ANSWERS = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'typicalTier2' }
let record
beforeAll(async () => { record = await recordOf('worked') })

describe('the tab container and the boxes inside it', () => {
  it('the Totals and What changed boxes use cost-box, not cost-panel', () => {
    const { container } = render(<Result record={record} ownPrices={[]} onOwnPricesChange={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Windows and doors/ }))
    const detail = container.querySelector('[data-testid="category-detail"]')
    for (const label of ['Totals for this category', 'What changed']) {
      const box = within(detail).getByRole('region', { name: label })
      expect(box.classList.contains('cost-box')).toBe(true)
      expect(box.classList.contains('cost-panel')).toBe(false)
      expect(box.querySelector('.cost-box-title')).not.toBeNull()
    }
  })
  it('App.css has no .cost-panel rule other than :focus (and the print list)', () => {
    expect(css).not.toMatch(/^\.cost-panel(?!:focus)/m)
    expect(css).toMatch(/^\.cost-panel:focus \{ outline: none; \}/m)
  })
})

describe('the Difference cell and the phone subtraction', () => {
  it('Difference is a real span with the phone-only class; the "=" is not font-size 0', () => {
    const { container } = render(<Result record={record} ownPrices={[]} onOwnPricesChange={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Windows and doors/ }))
    expect(container.querySelector('.cost-written-label')?.textContent).toBe('Difference')
    expect(css).not.toMatch(/font-size:\s*0[;\s}]/)
    expect(css).not.toMatch(/content:\s*"Difference"/)
  })
  it('a "your price" tag stays in the same inline row as its value', () => {
    const own = [{ option: 'ventilation.75.hrv', context: { sensible_recovery_pct: 75, airflow_ls: 30 }, total: 4200, unit: '$/dwelling unit', typedOn: '2026-12-17' }]
    return recordOf('mini').then((r) => {
      const { container } = render(<Result record={r} ownPrices={own} onOwnPricesChange={() => {}} />)
      fireEvent.click(screen.getByRole('button', { name: /Ventilation/ }))
      const tag = container.querySelector('.cost-sum .cost-your-price')
      expect(tag.closest('.cost-sum-valrow').querySelector('.cost-sum-val')).not.toBeNull()
    })
  })
})

describe('the Compared with row', () => {
  it('has no label text, and one CSS rule closes the label column at both widths', () => {
    const { container } = render(<CostTab answers={ANSWERS} onAnswer={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /Change/ }))
    const row = container.querySelector('[data-testid="question-baselineId"]')
    expect(row.querySelector('.cost-q-label').textContent).toBe('')
    expect(css).toMatch(/\.cost-q-row:has\(#cost-q-baselineId\) \{ grid-template-columns: 22px auto/)
  })
})
