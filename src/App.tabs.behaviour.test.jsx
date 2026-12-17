import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { render, screen, fireEvent, within } from '@testing-library/react'
import App from './App'

beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
})

const css = readFileSync('src/App.css', 'utf8')
const printBlock = css.slice(css.indexOf('@media print'))

describe('tab bar', () => {
  it('has Points and Cost tabs, Points selected first', () => {
    render(<App />)
    expect(screen.getByRole('tablist')).toBeTruthy()
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map(t => t.textContent)).toEqual(['Points', 'Cost'])
    expect(tabs[0].getAttribute('aria-selected')).toBe('true')
    expect(tabs[1].getAttribute('aria-selected')).toBe('false')
  })

  it('shows Cost when its tab is clicked, keeping Points mounted but hidden', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    expect(screen.getByRole('tab', { name: 'Cost' }).getAttribute('aria-selected')).toBe('true')
    const points = document.getElementById('points-panel')
    const cost = document.getElementById('cost-panel')
    expect(points.hidden).toBe(true)
    expect(cost.hidden).toBe(false)
    expect(points.getAttribute('role')).toBe('tabpanel')
    expect(cost.getAttribute('role')).toBe('tabpanel')
    expect(points.querySelector('.categories-container')).toBeTruthy()
  })

  it('moves between tabs with the arrow keys', () => {
    render(<App />)
    const [pointsTab, costTab] = screen.getAllByRole('tab')
    fireEvent.keyDown(pointsTab, { key: 'ArrowRight' })
    expect(costTab.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(costTab)
    fireEvent.keyDown(costTab, { key: 'ArrowLeft' })
    expect(pointsTab.getAttribute('aria-selected')).toBe('true')
  })

  it('keeps the wall builder state across Cost and back', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Build Assembly' }))
    expect(screen.getByRole('button', { name: 'Build Assembly' }).className).toContain('active')
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Points' }))
    expect(screen.getByRole('button', { name: 'Build Assembly' }).className).toContain('active')
  })

  it('"What does this cost?" at the foot of Points opens Cost', () => {
    render(<App />)
    const points = document.getElementById('points-panel')
    const button = within(points).getByRole('button', { name: 'What does this cost?' })
    expect(points.lastElementChild.contains(button)).toBe(true)
    fireEvent.click(button)
    expect(screen.getByRole('tab', { name: 'Cost' }).getAttribute('aria-selected')).toBe('true')
    expect(document.getElementById('cost-panel').hidden).toBe(false)
  })
})

describe('print', () => {
  it('marks the tab bar, the button and the Cost panel with classes the print rule hides', () => {
    render(<App />)
    expect(screen.getByRole('tablist').classList.contains('tab-bar')).toBe(true)
    expect(screen.getByRole('button', { name: 'What does this cost?' }).classList.contains('cost-cta')).toBe(true)
    expect(document.getElementById('cost-panel').classList.contains('cost-panel')).toBe(true)
  })

  it('the @media print rule in App.css hides those classes', () => {
    expect(printBlock).toMatch(/\.tab-bar[\s\S]*?\{[^}]*display:\s*none\s*!important/)
    for (const cls of ['.tab-bar', '.cost-cta-row', '.cost-panel']) {
      const hideRule = printBlock.match(/([^{}]*)\{\s*display:\s*none\s*!important/g).join(' ')
      expect(hideRule).toContain(cls)
    }
  })

  it('leaves Points visible to print even when Cost is showing', () => {
    // The print summary is outside both panels, so it prints from either tab.
    render(<App />)
    const summary = document.querySelector('.print-summary')
    expect(summary.closest('[role="tabpanel"]')).toBeNull()
  })
})
