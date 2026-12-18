// "What does this cost?" takes the builder, and keyboard focus, to the Cost tab.
import React from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'

beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
  Element.prototype.scrollIntoView = vi.fn()
})
afterEach(() => { delete Element.prototype.scrollIntoView })

describe('What does this cost?', () => {
  it('shows the Cost tab, moves focus to its panel and scrolls it into view', () => {
    render(<App />)
    const cta = screen.getByRole('button', { name: 'What does this cost?' })
    cta.focus()
    fireEvent.click(cta)
    const panel = document.getElementById('cost-panel')
    expect(panel.hidden).toBe(false)
    expect(document.activeElement).toBe(panel)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()
    expect(Element.prototype.scrollIntoView.mock.contexts.at(-1)).toBe(panel)
  })

  it('the Cost tab button itself leaves focus on the tab', () => {
    render(<App />)
    const tab = screen.getByRole('tab', { name: 'Cost' })
    tab.focus()
    fireEvent.click(tab)
    expect(document.activeElement).toBe(tab)
  })
})
