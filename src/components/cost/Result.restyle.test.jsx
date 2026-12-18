import React from 'react'
import { describe, it, expect, beforeAll } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import Result from './Result'
import { recordOf } from './costFixtures'

const records = {}
beforeAll(async () => {
  for (const name of ['worked', 'slab', 'zero', 'mini']) records[name] = await recordOf(name)
})
const show = (name, props = {}) => render(<Result record={records[name]} ownPrices={[]} onOwnPricesChange={() => {}} {...props} />)
const group = (label) => screen.getByRole('region', { name: label })

describe('the result card, restyled', () => {
  it('one card holds list, not picked, not costed and total in that order', () => {
    const { container } = show('worked')
    const card = container.querySelector('div.cost-breakdown')
    expect(card).not.toBeNull()
    const kids = [...card.children]
    expect(kids[0].getAttribute('aria-label')).toBe('Where the difference comes from')
    expect(kids[1].classList.contains('cost-unpicked') || kids[1].getAttribute('aria-label') === 'Not costed').toBe(true)
    const labels = kids.map((k) => k.getAttribute('aria-label') || k.getAttribute('data-testid') || k.className)
    expect(labels.indexOf('Not costed')).toBeLessThan(labels.indexOf('cost-total'))
    expect(card.querySelector('[data-testid="cost-total"]')).not.toBeNull()
    expect(card.querySelector('.cost-own-line')).toBeNull()
  })

  it('a closed row shows both houses descriptions with filled and hollow squares', () => {
    show('worked')
    const btn = screen.getByRole('button', { name: /Windows and doors/ })
    expect(btn.textContent).not.toMatch(/This design:/)
    const li = btn.closest('li')
    const dl = li.querySelector('dl.cost-cat-spec')
    expect(dl).not.toBeNull()
    expect(btn.contains(dl)).toBe(false)
    expect(dl.textContent).toContain('This design:')
    expect(dl.textContent).toContain('Typical Tier 2:')
    expect(dl.querySelector('.cost-house-square')).not.toBeNull()
    expect(dl.querySelector('.cost-house-square-hollow')).not.toBeNull()
    expect(btn.getAttribute('aria-label')).toBeNull()
    expect(btn.textContent).toMatch(/^Windows and doors\s*\+\$10,000\s*more$/)
  })

  it('an open row keeps both houses lines in its head', () => {
    show('worked')
    const btn = screen.getByRole('button', { name: /Above-ground walls/ })
    fireEvent.click(btn)
    expect(btn.closest('li').querySelector('dl.cost-cat-spec').textContent).toContain('This design:')
  })

  it('a closed row has a chevron that turns when opened', () => {
    show('worked')
    const btn = screen.getByRole('button', { name: /Above-ground walls/ })
    const chev = btn.querySelector('svg')
    expect(chev).not.toBeNull()
    expect(chev.getAttribute('aria-hidden')).toBe('true')
    expect(chev.getAttribute('data-open')).toBe('false')
    fireEvent.click(btn)
    expect(btn.querySelector('svg').getAttribute('data-open')).toBe('true')
  })

  it('each not-picked row shows its figure from the record', () => {
    show('zero')
    const g = group('Not picked: the same as Code minimum')
    const rows = g.querySelectorAll('li')
    expect(rows.length).toBe(5)
    rows.forEach((li) => expect(li.querySelector('.cost-cat-figure').textContent).toBe('$0'))
  })

  it('heated volume reads as a dashed tag, with no "Not costed" heading when it is the only one', () => {
    show('worked')
    const g = group('Not costed')
    expect(within(g).queryByRole('heading')).toBeNull()
    expect(g.querySelector('.cost-uncosted-tag').textContent).toBe('earns points; not costed')
    expect(within(g).getByText('Heated volume')).toBeTruthy()
  })

  it('keeps a "Not costed" heading when another category is not costed', () => {
    show('slab')
    expect(within(group('Not costed')).getByRole('heading', { name: 'Not costed' })).toBeTruthy()
    expect(within(group('Not costed')).getByText('No below-grade wall on a slab')).toBeTruthy()
  })

  it('the total reads "Total compared with Typical Tier 2"', () => {
    show('worked')
    const t = screen.getByTestId('cost-total')
    expect(within(t).getByText('Total compared with Typical Tier 2')).toBeTruthy()
    expect(within(t).getByText('+$22,500')).toBeTruthy()
  })

  it('"Costs are not printed." follows the card', () => {
    const { container } = show('worked')
    const card = container.querySelector('div.cost-breakdown')
    expect(card.nextElementSibling.textContent).toBe('Costs are not printed.')
  })

  it('a decrease keeps its minus and a hollow bar under the figure', () => {
    show('mini')
    const btn = screen.getByRole('button', { name: /Windows and doors/ })
    const money = btn.querySelector('.cost-money')
    expect(money.textContent).toContain('\u2212$500')
    expect(money.textContent).toContain('less')
    expect(money.querySelector('.cost-sr-only').textContent).toBe('less')
    const kids = [...money.children].map((k) => k.className)
    expect(kids.findIndex((c) => c.includes('cost-cat-figure'))).toBeLessThan(kids.findIndex((c) => c.includes('cost-bar-track')))
    expect(money.querySelector('.cost-bar-hollow')).not.toBeNull()
  })

  it('every figure sits in .cost-money, the right-hand column', () => {
    const { container } = show('mini')
    container.querySelectorAll('.cost-cat-figure').forEach((f) => expect(f.closest('.cost-money')).not.toBeNull())
    expect(screen.getByTestId('cost-total').querySelector('.cost-money')).not.toBeNull()
  })
})
