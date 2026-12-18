import React from 'react'
import { Clock } from './icons'

export const UNAVAILABLE_TEXT = 'Prices are temporarily unavailable. Your points are not affected. Your house details and your own prices are kept.'

// The result area when the cost system cannot be reached (Cost tab design 7.3). The questions above stay usable.
// The mock-up's heading and three lines are what a sighted reader sees; a screen reader gets the whole sentence once, as the heading and list; the hidden copy of the sentence is kept for tests and is not read twice.
export default function Unavailable({ onRetry }) {
  return (
    <div className="cost-unavailable" role="status">
      <Clock aria-hidden="true" />
      <div>
        <span className="cost-sr-only" aria-hidden="true">{UNAVAILABLE_TEXT}</span>
        <h2>Prices are temporarily unavailable.</h2>
        <ul>
          <li>Your points are not affected.</li>
          <li className="next">Try again in a few minutes.</li>
          <li>Your house details and your own prices are kept.</li>
        </ul>
        <button type="button" className="cost-change cost-retry" onClick={onRetry}>Try again</button>
      </div>
    </div>
  )
}
