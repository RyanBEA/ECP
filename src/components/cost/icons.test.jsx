import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Pencil, Chevron, Clock, Info, ChartDots, Check } from './icons.jsx'

describe.each([
  ['Pencil', Pencil], ['Chevron', Chevron], ['Clock', Clock], ['Info', Info], ['ChartDots', ChartDots], ['Check', Check],
])('%s', (_, Icon) => {
  it('is a hidden svg with no title', () => {
    const { container } = render(<Icon />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.getAttribute('focusable')).toBe('false')
    expect(svg.querySelector('title')).toBeNull()
  })
})
