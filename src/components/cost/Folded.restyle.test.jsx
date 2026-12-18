import React from 'react'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import FoldedHouse from './FoldedHouse'
import Result from './Result'
import { recordOf } from './costFixtures'

const LONGEST = 'Row middle · 2 storeys · 2,000 sq ft or more · more windows · crawl space, with a heat pump'

describe('folded house line, restyled', () => {
  it('graphic panel, round check, bold Your house, Change with a pencil', () => {
    const { container } = render(<FoldedHouse summary="x" answers={{}} onChange={() => {}} />)
    expect(container.querySelector('.cost-house-graphic-small').classList.contains('cost-graphic-panel')).toBe(true)
    expect(container.querySelector('.cost-folded-check svg[aria-hidden="true"]')).not.toBeNull()
    expect(container.querySelector('.cost-folded-text strong').textContent).toBe('Your house')
    expect(container.querySelector('button.cost-change svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('the summary sits in its own block that wraps', () => {
    const { container } = render(<FoldedHouse summary="x" answers={{}} onChange={() => {}} />)
    expect(container.querySelector('.cost-folded-text .cost-folded-values').textContent).toBe('x')
  })

  it('the longest summary at 400 px: Change is a sibling after the text block', () => {
    const { container } = render(<div style={{ width: 400 }}><FoldedHouse summary={LONGEST} answers={{}} onChange={() => {}} /></div>)
    const text = container.querySelector('.cost-folded-text')
    expect(text.nextElementSibling.classList.contains('cost-change')).toBe(true)
    expect(text.textContent).toContain(LONGEST)
  })
})

describe('answer block, restyled', () => {
  const record = () => {
    return recordOf('worked')
  }
  it('amount and words are separate spans, the h2 text unchanged; basis in .cost-answer-basis', async () => {
    const r = await record()
    const { container } = render(<Result record={r} />)
    const h2 = container.querySelector('h2.cost-answer-figure')
    const amount = h2.querySelector('.cost-answer-amount')
    const words = h2.querySelector('.cost-answer-words')
    expect(amount).not.toBeNull()
    expect(words).not.toBeNull()
    // The visible spans are hidden from assistive tech; one visually hidden span reads the whole sentence
    expect(h2.querySelector('.cost-answer-read').textContent).toBe(`${amount.textContent} ${words.textContent}`)
    expect(container.querySelector('.cost-answer .cost-answer-basis').textContent).toMatch(/^Based on|picked/)
  })
})
