import React from 'react'
import { describe, it, expect, beforeAll } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Result from './Result'
import Unavailable, { UNAVAILABLE_TEXT } from './Unavailable'
import { recordOf } from './costFixtures'

const css = readFileSync(resolve('src/App.css'), 'utf8')
let record
beforeAll(async () => { record = await recordOf('worked') })
const show = () => render(<Result record={record} ownPrices={[]} onOwnPricesChange={() => {}} />)

describe('looks taken from the mock-up (Ryan 2026-12-18)', () => {
  it('the Next row has the mock-up purple left bar', () => {
    expect(css).toMatch(/\.cost-q-row\.cost-q-is-next\s*\{[^}]*box-shadow:\s*inset 4px 0 0 var\(--primary\)/)
  })

  it('the SRE (?) shows on a closed category row, as "HRV 75% SRE (?)"', () => {
    show()
    const row = screen.getByRole('button', { name: /Ventilation/ })
    expect(row.getAttribute('aria-expanded')).toBe('false')
    const spec = row.closest('li').querySelector('.cost-cat-spec')
    expect(spec.querySelector('[data-tip="sre"]')).not.toBeNull()
  })

  it('the phone receipt carries the filled and hollow house squares', () => {
    show()
    fireEvent.click(screen.getByRole('button', { name: /Windows and doors/ }))
    const written = document.querySelector('.cost-totals-written')
    expect(written.querySelectorAll('.cost-house-square:not(.cost-house-square-hollow)').length).toBe(1)
    expect(written.querySelectorAll('.cost-house-square-hollow').length).toBe(1)
    const lines = written.querySelectorAll('.cost-written-line')
    expect(lines[0].querySelector('.cost-house-square-hollow')).toBeNull()
    expect(lines[1].querySelector('.cost-house-square-hollow')).not.toBeNull()
  })

  it('the unavailable card: a screen reader gets the visible heading and list, not the hidden copy of the sentence', () => {
    render(<Unavailable onRetry={() => {}} />)
    const card = screen.getByRole('status')
    expect(screen.getByText(UNAVAILABLE_TEXT).getAttribute('aria-hidden')).toBe('true')
    expect(card.querySelector('h2').closest('[aria-hidden="true"]')).toBeNull()
    expect(card.querySelector('ul').closest('[aria-hidden="true"]')).toBeNull()
  })
})
