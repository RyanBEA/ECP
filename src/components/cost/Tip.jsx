import React, { useState, useId, useRef } from 'react'

// The short words behind each (?) on the Cost tab. Plain words for a builder; Ryan checks them at QA.
export const TIP_TEXTS = {
  storeys: 'Count the floors above the ground. A basement or crawl space is not one of them.',
  floorArea: 'The floor area of the floors above ground, added up. The basement is not counted.',
  windows: 'How much of the walls is windows and doors: fewer, typical or more. Pick Typical if you are not sure.',
  comparedWith: 'The house your design is compared with. The difference shown is your design minus this house.',
  sre: 'Sensible recovery efficiency: how much of the heat in the stale air going out the ventilator moves into the fresh air coming in. A higher number saves more heat.',
  strapping: 'Thin wood strips fastened over the outside insulation. They hold the siding on and leave a small air gap behind it.',
  quantityLine: 'How much of the item the price is multiplied by, taken from the size of this house.',
  yourPrice: 'You typed this price in place of the one we found.',
}

// A (?) button that shows its words on focus, hover or tap, and hides them on Escape or when focus leaves. term: a
// key of TIP_TEXTS. The button is described by the words, so a screen reader says them.
export default function Tip({ term, className = '' }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const justFocused = useRef(false)
  const name = term === 'yourPrice' ? 'your price' : term.replace(/([A-Z])/g, ' $1').toLowerCase()
  // Focus opens it, so the click that gave the focus must not close it again.
  const click = () => {
    if (justFocused.current) { justFocused.current = false; return }
    setOpen((o) => !o)
  }
  return (
    <span className={`cost-tip ${className}`.trim()} data-open={open}>
      <button type="button" className="cost-tip-button" data-tip={term} aria-label={`What is this? (${name})`}
        aria-describedby={id} aria-expanded={open}
        onFocus={() => { justFocused.current = true; setOpen(true) }}
        onBlur={() => { justFocused.current = false; setOpen(false) }}
        onClick={click}
        onKeyDown={(e) => { if (e.key === 'Escape') { setOpen(false); justFocused.current = false } }}>
        ?
      </button>
      <span id={id} role="tooltip" className="cost-tip-text">{text(term)}</span>
    </span>
  )
}

const text = (term) => TIP_TEXTS[term]
