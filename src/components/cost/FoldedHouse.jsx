import React from 'react'
import HouseGraphic from './HouseGraphic'
import { Check, Pencil } from './icons'

// The answered questions folded into one line: a check, the answers in words, and Change.
// changeRef: a ref the Change button is given, so the Cost tab can move focus to it.
export default function FoldedHouse({ summary, answers = {}, onChange, changeRef }) {
  return (
    <div className="cost-folded">
      <span className="cost-house-graphic cost-house-graphic-small cost-graphic-panel" aria-hidden="true"><HouseGraphic answers={answers} small /></span>
      <div className="cost-folded-text">
        <span className="cost-folded-head">
          <span className="cost-folded-check" aria-hidden="true"><Check /></span>
          <strong>Your house</strong>
        </span>
        <span className="cost-folded-values">{summary}</span>
      </div>
      <button type="button" className="cost-change" onClick={onChange} ref={changeRef}><Pencil />Change</button>
    </div>
  )
}
