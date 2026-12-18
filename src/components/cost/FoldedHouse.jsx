import React from 'react'
import HouseGraphic from './HouseGraphic'

// The answered questions folded into one line: a check, the answers in words, and Change.
// changeRef: a ref the Change button is given, so the Cost tab can move focus to it.
export default function FoldedHouse({ summary, answers = {}, onChange, changeRef }) {
  return (
    <div className="cost-folded">
      <span className="cost-house-graphic cost-house-graphic-small" aria-hidden="true"><HouseGraphic answers={answers} small /></span>
      <span className="cost-q-check" aria-hidden="true">✓</span>
      <div className="cost-folded-text">
        <strong>Your house</strong>
        <span>{summary}</span>
      </div>
      <button type="button" className="cost-change" onClick={onChange} ref={changeRef}>Change</button>
    </div>
  )
}
