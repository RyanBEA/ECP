import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render } from '@testing-library/react'
import App from './App'

// Everything Points shows, header to footer, plus the print summary.
// The tab bar and the "What does this cost?" button sit outside these
// regions, so this snapshot is the same before and after the tab bar.
const POINTS_REGIONS = [
  '.app-header',
  '.app-intro',
  '.categories-container',
  '.app-footer',
  '.app-version',
  '.print-summary',
]

function pointsDom(container) {
  return POINTS_REGIONS.map(sel => {
    const el = container.querySelector(sel)
    return `<!-- ${sel} -->\n${el ? el.outerHTML : 'MISSING'}`
  }).join('\n')
}

describe('Points tab content', () => {
  beforeEach(() => {
    // PrintSummary prints today's date; freeze it so the snapshot holds on any day.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-17T12:00:00'))
    window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders the same DOM as before the tab bar', () => {
    const { container } = render(<App />)
    expect(pointsDom(container)).toMatchSnapshot()
  })
})
