import React from 'react'

// The answered questions folded into one line: a check, the answers in words, and Change.
export default function FoldedHouse({ summary, onChange }) {
  return (
    <div className="cost-folded">
      <span className="cost-house-graphic cost-house-graphic-small" aria-hidden="true" />
      <span className="cost-q-check" aria-hidden="true">✓</span>
      <div className="cost-folded-text">
        <strong>Your house</strong>
        <span>{summary}</span>
      </div>
      <button type="button" className="cost-change" onClick={onChange}>Change</button>
    </div>
  )
}
