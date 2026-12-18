import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import HouseQuestions, { CostPlaceholder } from './HouseQuestions'
import CostTab from './CostTab'

const house3 = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000' }
const full = { ...house3, windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'typicalTier2' }
const groups = (c) => [...c.querySelectorAll('.field-group')]

describe('question boxes, restyled', () => {
  it('the placeholder says what shows once all 7 questions are answered', () => {
    const { container } = render(<CostPlaceholder answers={house3} />)
    expect(container.querySelector('.cost-placeholder-body p').textContent)
      .toBe('Shows here once all 7 questions are answered: what this design costs compared with the house you pick in 3, and where the difference comes from.')
  })

  it('each box counts its answered questions', () => {
    const { container } = render(<HouseQuestions answers={house3} onAnswer={() => {}} />)
    expect(groups(container).map((g) => g.querySelector('.field-group-aside').textContent)).toEqual(['3 of 5', '0 of 1', '0 of 1'])
    expect(container.querySelector('.field-group-title').textContent).toBe('House')
  })

  it('buttons carry the column count', () => {
    const { container } = render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const cols = (f) => container.querySelector(`[data-testid="question-${f}"] .cost-q-buttons`).getAttribute('data-cols')
    expect(['houseType', 'storeys', 'sizeBand', 'windowsBand', 'foundation', 'heatPump', 'baselineId'].map(cols)).toEqual(['4', '2', '2', '3', '3', '2', '2'])
  })

  it('Compared with has no second label', () => {
    const { container } = render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const q = container.querySelector('[data-testid="question-baselineId"]')
    expect(q.querySelector('.cost-q-label').textContent).not.toContain('Compared with')
    expect(q.querySelector('[role="group"]').getAttribute('aria-label')).toBe('Compared with')
  })

  it('the heating note has its info icon', () => {
    const { container } = render(<HouseQuestions answers={{}} onAnswer={() => {}} />)
    const note = container.querySelector('.cost-q-note')
    expect(note.textContent).toBe("Doesn't change the costs on this tab.")
    expect(note.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('"What Typical Tier 2 includes" stays a details/summary with a chevron icon', () => {
    const { container } = render(<HouseQuestions answers={full} onAnswer={() => {}} />)
    const summary = container.querySelector('details.cost-baseline-contents > summary')
    expect(summary.textContent).toBe('What Typical Tier 2 includes')
    expect(summary.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('renders Done last in the questions only when given onDone', () => {
    const { container, rerender } = render(<HouseQuestions answers={full} onAnswer={() => {}} />)
    expect(container.querySelector('.cost-done')).toBeNull()
    rerender(<HouseQuestions answers={full} onAnswer={() => {}} onDone={() => {}} />)
    expect(container.querySelector('.cost-questions').lastElementChild.classList.contains('cost-done')).toBe(true)
  })

  it('Done sits inside the questions, before the result, when reopened', () => {
    const { container } = render(<CostTab answers={full} active={false} />)
    fireEvent.click(within(container).getByRole('button', { name: 'Change' }))
    const done = screen.getByRole('button', { name: 'Done' })
    expect(done.parentElement.classList.contains('cost-questions')).toBe(true)
    expect(done.parentElement.lastElementChild).toBe(done)
    fireEvent.click(done)
    expect(container.querySelector('.cost-folded')).not.toBeNull()
  })
})
