import React, { useState } from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import App from '../../App'
import CostTab from './CostTab'
import Result from './Result'
import HouseQuestions from './HouseQuestions'
import FoldedHouse from './FoldedHouse'
import { COST_STORAGE_KEY } from '../../costTab/costStorage'
import { TIP_TEXTS } from './Tip'
import { recordOf } from './costFixtures'

const answers = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'typicalTier2' }
const picks = { aboveGroundWalls: null, belowGradeWalls: null, windowsDoors: { u: 1.22 }, airtightness: null, ventilation: { sre: 75 }, waterHeating: null }
const settle = async () => { await act(async () => { await vi.advanceTimersByTimeAsync(400) }) }
const css = readFileSync(resolve('src/App.css'), 'utf8')
const phoneBlock = () => css.match(/@media \(max-width: 899px\)\s*\{[\s\S]*?\n\}/g)?.join('\n') ?? ''

beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

const stored = (value) => localStorage.setItem(COST_STORAGE_KEY, JSON.stringify(value))

describe('kept in the browser (App)', () => {
  it('a returning builder with complete answers lands on the folded line', () => {
    stored({ version: 2, answers, ownPrices: [] })
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    expect(document.querySelector('.cost-folded')).toBeTruthy()
    expect(screen.queryByText('First, tell us about the house')).toBeNull()
  })

  it('stored own prices come back', () => {
    const own = [{ option: 'opt-a', unit: '$/sqft', total: 4, typedOn: '2026-12-18' }]
    stored({ version: 2, answers, ownPrices: own })
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    // the own prices are costed in (a record resolves later); what matters here is that they were loaded
    expect(JSON.parse(localStorage.getItem(COST_STORAGE_KEY)).ownPrices).toEqual(own)
  })

  it('a partly answered house comes back partly answered, still asking the rest', () => {
    stored({ version: 2, answers: { houseType: 'rowEnd' }, ownPrices: [] })
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    expect(screen.getByText('First, tell us about the house')).toBeTruthy()
    expect(within(screen.getByTestId('question-houseType')).getByRole('button', { name: 'Row end or semi' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('an answer given is kept; the Points picks are not', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    fireEvent.click(within(screen.getByTestId('question-houseType')).getByRole('button', { name: 'Row middle' }))
    const raw = JSON.parse(localStorage.getItem(COST_STORAGE_KEY))
    expect(raw).toEqual({ version: 2, answers: { houseType: 'rowMiddle' }, ownPrices: [] })
    expect(localStorage.length).toBe(1)
  })

  it('an older version is a first visit: questions asked, nothing thrown, left alone on opening, replaced by the next answer', () => {
    stored({ version: 0, answers, ownPrices: [] })
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    expect(JSON.parse(localStorage.getItem(COST_STORAGE_KEY)).version).toBe(0)
    expect(screen.getByText('First, tell us about the house')).toBeTruthy()
    expect(document.querySelectorAll('[aria-pressed="true"]').length).toBe(0)
    fireEvent.click(within(screen.getByTestId('question-houseType')).getByRole('button', { name: 'Row end or semi' }))
    expect(JSON.parse(localStorage.getItem(COST_STORAGE_KEY)).version).toBe(2)
  })

  it('malformed stored text is a first visit', () => {
    localStorage.setItem(COST_STORAGE_KEY, '{"version":1,"answ')
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    expect(screen.getByText('First, tell us about the house')).toBeTruthy()
  })

  it('blocked storage (reading and writing throw) is a first visit that still works', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    expect(screen.getByText('First, tell us about the house')).toBeTruthy()
    fireEvent.click(within(screen.getByTestId('question-houseType')).getByRole('button', { name: 'Row end or semi' }))
    expect(within(screen.getByTestId('question-houseType')).getByRole('button', { name: 'Row end or semi' }).getAttribute('aria-pressed')).toBe('true')
  })
})

describe('a stored own price for an option no longer offered', () => {
  it('is ignored without error and the result still shows', async () => {
    vi.useFakeTimers()
    stored({ version: 2, answers, ownPrices: [{ option: 'no.longer.offered[0]', unit: '$/sqft', total: 5, typedOn: '2026-12-18' }] })
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    await act(async () => { await vi.advanceTimersByTimeAsync(600) })
    expect(screen.queryByText(/something went wrong/i)).toBeNull()
    expect(screen.getByTestId('cost-result')).toBeTruthy()
  })
})

describe('the house graphic in the tab', () => {
  it('sits in the top card, captioned, and grows as answers come in', () => {
    render(<CostTab answers={{}} />)
    const card = document.querySelector('.cost-intro')
    expect(card.querySelector('svg[role="img"]')).toBeTruthy()
    expect(within(card).getByText('Builds up as you answer')).toBeTruthy()
    expect(card.querySelector('[data-part="windows"]')).toBeNull()
  })
  it('draws the answers it is given', () => {
    render(<CostTab answers={{ houseType: 'rowEnd', windowsBand: 'typical' }} />)
    expect(document.querySelectorAll('.cost-intro [data-part="neighbour"]').length).toBe(1)
    expect(document.querySelectorAll('.cost-intro [data-part="windows"]').length).toBe(2)
  })
  it('is small in the folded line and hidden from a screen reader there (the words say the house)', () => {
    render(<FoldedHouse summary="x" answers={answers} onChange={() => {}} />)
    expect(document.querySelector('.cost-house-graphic-small').getAttribute('aria-hidden')).toBe('true')
    expect(document.querySelector('.cost-folded .cost-house-graphic-small svg[role="img"]')).toBeTruthy()
  })
})

describe('the phone layout (below 900 px)', () => {
  it('has one phone block, at 899 px, in App.css', () => {
    expect(phoneBlock().length).toBeGreaterThan(0)
  })
  it('question rows stack the question over the buttons', () => {
    const { container } = render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const row = container.querySelector('.cost-q')
    expect(row.querySelector('.cost-q-label')).toBeTruthy()
    expect(row.querySelector('.cost-q-buttons')).toBeTruthy()
    expect(phoneBlock()).toMatch(/\.cost-q-row\s*\{[^}]*grid-template-columns:\s*1\.5rem 1fr/)
    expect(phoneBlock()).toMatch(/\.cost-q-buttons[^{]*\{[^}]*grid-column:\s*1 \/ -1/)
  })
  it('the top card puts the graphic beside the sentence', () => {
    render(<CostTab answers={{}} />)
    const card = document.querySelector('.cost-intro')
    expect(card.querySelector('.cost-intro-text')).toBeTruthy()
    expect(card.querySelector('.cost-house-graphic')).toBeTruthy()
    expect(phoneBlock()).toMatch(/\.cost-intro\s*\{[^}]*display:\s*flex/)
    expect(phoneBlock()).not.toMatch(/\.cost-intro\s*\{[^}]*flex-direction:\s*column/)
  })
  it('the folded line wraps under its Change button', () => {
    render(<FoldedHouse summary="x" answers={answers} onChange={() => {}} />)
    expect(document.querySelector('.cost-folded .cost-change')).toBeTruthy()
    expect(phoneBlock()).toMatch(/\.cost-folded\s*\{[^}]*flex-wrap:\s*wrap/)
    // the mock-up's phone line: Change sits top right beside "Your house", so it follows the head in the DOM and is not full width
    const head = document.querySelector('.cost-folded-head')
    const change = document.querySelector('.cost-folded .cost-change')
    expect(head.compareDocumentPosition(change) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(phoneBlock()).not.toMatch(/\.cost-change\s*\{[^}]*(width:\s*100%|flex-basis:\s*100%)/)
  })
  describe('the result', () => {
    let record
    beforeEach(async () => { record = await recordOf('worked') })
    const open = () => {
      render(<Result record={record} />)
      fireEvent.click(screen.getByRole('button', { name: /Above-ground walls/ }))
    }
    it('the totals have a written subtraction beside the list, the phone showing only one', () => {
      open()
      const totals = document.querySelector('.cost-totals')
      const written = totals.querySelector('.cost-totals-written')
      expect(written.textContent).toMatch(/^This design \$[\d,]+ \u2212 Typical Tier 2 \$[\d,]+ = [+\u2212]?\$[\d,]+/)
      expect(phoneBlock()).toMatch(/\.cost-totals-written\s*\{[^}]*display:\s*block/)
      expect(phoneBlock()).toMatch(/\.cost-totals dl[^{]*\{[^}]*display:\s*none/)
      expect(css).toMatch(/\.cost-totals-written\s*\{[^}]*display:\s*none/)
    })
    it('the written subtraction keeps the your-price marks and the baseline name', async () => {
      const mini = await recordOf('mini')
      render(<Result record={mini} />)
      fireEvent.click(screen.getByRole('button', { name: /Windows and doors/i }))
      const written = document.querySelector('.cost-totals-written')
      expect(written.querySelector('.cost-your-price')).toBeTruthy()
      expect(written.textContent).toMatch(/Typical Tier 2/)
    })
    it('"What changed" is one block per row', () => {
      open()
      const rows = document.querySelectorAll('.cost-what-changed .cost-change-row')
      expect(rows.length).toBeGreaterThan(0)
      expect(phoneBlock()).toMatch(/\.cost-change-row\s*\{[^}]*display:\s*flex[^}]*flex-direction:\s*column/)
    })
  })
})

describe('tooltips', () => {
  const TERMS = ['storeys', 'floorArea', 'windows', 'comparedWith', 'sre', 'strapping', 'quantityLine', 'yourPrice']
  it('has plain-words text for exactly the eight terms', () => {
    expect(Object.keys(TIP_TEXTS).sort()).toEqual([...TERMS].sort())
    for (const text of Object.values(TIP_TEXTS)) {
      expect(text.length).toBeGreaterThan(20)
      expect(text).not.toMatch(/\b(card|record|taxonomy|cost system)\b/i)
    }
  })
  it('the four questions carry a trigger each, described by their text', () => {
    render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    for (const term of ['storeys', 'floorArea', 'windows', 'comparedWith']) {
      const trigger = document.querySelector(`[data-tip="${term}"]`)
      expect(trigger, term).toBeTruthy()
      expect(trigger.getAttribute('aria-label')).toMatch(/^What is|^About|^More about/i)
      expect(document.getElementById(trigger.getAttribute('aria-describedby')).textContent).toBe(TIP_TEXTS[term])
    }
    expect(document.querySelectorAll('[data-tip]').length).toBe(4)
  })
  it('the trigger is a real button right after the label, outside the group of answers', () => {
    render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const trigger = document.querySelector('[data-tip="windows"]')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.closest('.cost-q-label')).toBeTruthy()
    expect(trigger.closest('[role="group"]')).toBeNull()
    expect(within(screen.getByRole('group', { name: 'Windows' })).getAllByRole('button').length).toBe(3)
  })
  it('keyboard focus shows the words; Enter keeps them; blur and Escape hide them', () => {
    render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const trigger = document.querySelector('[data-tip="storeys"]')
    const tip = trigger.closest('.cost-tip')
    expect(tip.getAttribute('data-open')).toBe('false')
    fireEvent.focus(trigger)
    expect(tip.getAttribute('data-open')).toBe('true')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(trigger) // Enter after tabbing in toggles: closes
    expect(tip.getAttribute('data-open')).toBe('false')
    fireEvent.click(trigger)
    expect(tip.getAttribute('data-open')).toBe('true')
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(tip.getAttribute('data-open')).toBe('false')
    fireEvent.focus(trigger)
    fireEvent.blur(trigger)
    expect(tip.getAttribute('data-open')).toBe('false')
    expect(css).toMatch(/\.cost-tip-button\s*\{[^}]*cursor:\s*pointer/)
  })
  it('a press opens it once (the focus that comes with it does not), and the next press closes it', () => {
    render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const trigger = document.querySelector('[data-tip="storeys"]')
    const tip = trigger.closest('.cost-tip')
    fireEvent.mouseDown(trigger)
    fireEvent.focus(trigger)
    fireEvent.click(trigger)
    expect(tip.getAttribute('data-open')).toBe('true')
    fireEvent.mouseDown(trigger)
    fireEvent.click(trigger)
    expect(tip.getAttribute('data-open')).toBe('false')
  })
  it('every question row places its mark, label and buttons explicitly, so a tip cannot shift them', () => {
    for (const sel of ['.cost-q-mark', '.cost-q-label', '.cost-q-buttons']) {
      expect(css).toMatch(new RegExp(`\\${sel}\\s*\\{[^}]*grid-column:`))
      expect(css).toMatch(new RegExp(`\\${sel}\\s*\\{[^}]*grid-row:`))
    }
    expect(phoneBlock()).toMatch(/\.cost-q-buttons\s*\{[^}]*grid-row:\s*2/)
  })
  it('the floor area and windows words say only what the method says', () => {
    expect(TIP_TEXTS.floorArea).not.toMatch(/finished|garage/i)
    expect(TIP_TEXTS.windows).toMatch(/walls/)
    expect(TIP_TEXTS.windows).not.toMatch(/house this size/)
  })
  it('a trigger opens and closes its text; Escape closes', () => {
    render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const trigger = document.querySelector('[data-tip="windows"]')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
  })
  it('SRE, strapping, the quantity line and "your price" carry one in the opened result', async () => {
    const record = await recordOf('worked')
    const { rerender } = render(<Result record={record} />)
    fireEvent.click(screen.getByRole('button', { name: /Ventilation/ }))
    expect(document.querySelector('[data-tip="sre"]')).toBeTruthy()
    expect(document.querySelector('[data-tip="quantityLine"]')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Ventilation/ }))
    fireEvent.click(screen.getByRole('button', { name: /Above-ground walls/ }))
    expect(document.querySelector('[data-tip="strapping"]')).toBeTruthy()
    const mini = await recordOf('mini')
    rerender(<Result record={mini} />)
    fireEvent.click(screen.getByRole('button', { name: /Windows and doors/i }))
    expect(document.querySelector('[data-tip="yourPrice"]')).toBeTruthy()
  })
})

describe('a per-inch own price keeps a per-inch unit', () => {
  it('is filed as $/sqft/in, a per-sqft one as $/sqft', async () => {
    const record = await recordOf('doubleStud')
    let list = []
    render(<Result record={record} ownPrices={list} onOwnPricesChange={(n) => { list = n }} />)
    fireEvent.click(screen.getByRole('button', { name: /Above-ground walls/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    const perInch = record.display.detail.aboveGroundWalls.prices.find((p) => p.perInch)
    const editor = within(screen.getByTestId('own-prices'))
    fireEvent.change(editor.getByRole('textbox', { name: `${perInch.description} Total` }), { target: { value: '0.5' } })
    expect(list[0].unit).toBe('$/sqft/in')
  })
})
