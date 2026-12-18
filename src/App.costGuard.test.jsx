// A throw while reading the Points picks for costing stays inside the Cost tab: the Points tab renders.
import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('./costTab/picksFromPoints', () => ({
  picksFromPoints: () => { throw new Error('a category id renamed in the YAML') },
}))
const { default: App } = await import('./App')

beforeEach(() => {
  window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {} })
})

describe('picksFromPoints throwing', () => {
  it('leaves the Points tab rendered and shows the neutral line on Cost', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<App />)
    spy.mockRestore()
    expect(document.getElementById('points-panel').querySelector('.categories-container')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: 'Cost' }))
    expect(screen.getByText('The cost comparison could not be shown. Your points are not affected.')).toBeTruthy()
  })
})
