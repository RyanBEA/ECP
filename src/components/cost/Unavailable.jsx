import React from 'react'

export const UNAVAILABLE_TEXT = 'Prices are temporarily unavailable. Your points are not affected. Your house details and your own prices are kept.'

// The result area when the cost system cannot be reached (Cost tab design 7.3). The questions above stay usable.
export default function Unavailable({ onRetry }) {
  return (
    <div className="cost-unavailable" role="status">
      <p>{UNAVAILABLE_TEXT}</p>
      <button type="button" onClick={onRetry}>Try again</button>
    </div>
  )
}
