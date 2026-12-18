import React from 'react'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import CostFieldGroup from './CostFieldGroup'

describe('CostFieldGroup', () => {
  it('renders number, title and children with the field-group classes', () => {
    const { container } = render(<CostFieldGroup number={1} title="T">x</CostFieldGroup>)
    expect(container.innerHTML).toBe(
      '<div class="field-group"><div class="field-group-head"><div class="field-group-num">1</div><div class="field-group-title">T</div></div>x</div>',
    )
  })

  it('renders the aside after the title', () => {
    const { container } = render(<CostFieldGroup number={2} title="T" aside="3 of 5">x</CostFieldGroup>)
    expect(container.querySelector('.field-group-title + .field-group-aside').textContent).toBe('3 of 5')
  })

  it('appends className', () => {
    const { container } = render(<CostFieldGroup number={2} title="T" className="extra">x</CostFieldGroup>)
    expect(container.querySelector('.field-group').className).toBe('field-group extra')
  })
})
