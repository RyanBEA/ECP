import React from 'react'
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import Unavailable, { UNAVAILABLE_TEXT } from './Unavailable'

describe('Unavailable', () => {
  it('a card with a clock, the title as a heading, three lines, and Try again', () => {
    render(<Unavailable onRetry={() => {}} />)
    const card = screen.getByRole('status')
    expect(card.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(card.querySelector('h2').textContent).toBe('Prices are temporarily unavailable.')
    const items = [...card.querySelectorAll('li')].map((li) => li.textContent)
    expect(items).toEqual(['Your points are not affected.', 'Try again in a few minutes.', 'Your house details and your own prices are kept.'])
    expect(card.querySelector('li.next').textContent).toBe('Try again in a few minutes.')
    const button = screen.getByRole('button', { name: 'Try again' })
    expect(button.classList.contains('cost-change')).toBe(true)
    expect(button.classList.contains('cost-retry')).toBe(true)
    // a screen reader gets the whole sentence once
    expect(screen.getByText(UNAVAILABLE_TEXT).classList.contains('cost-sr-only')).toBe(true)
  })
})
