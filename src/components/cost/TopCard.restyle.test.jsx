import React from 'react'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import CostTab from './CostTab'
import { CostPlaceholder } from './HouseQuestions'

describe('top card and placeholder, restyled', () => {
  it('placeholder shows the chart icon and one chip per question left', () => {
    const answers = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000' }
    const { container } = render(<CostPlaceholder answers={answers} />)
    const chips = container.querySelectorAll('.cost-placeholder-left a.cost-left-chip')
    expect(chips.length).toBe(4)
    expect(container.querySelector('.cost-placeholder-icon svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('top card frames the graphic', () => {
    const { container } = render(<CostTab answers={{}} />)
    expect(container.querySelector('figure.cost-house-graphic').classList.contains('cost-graphic-panel')).toBe(true)
  })
})
