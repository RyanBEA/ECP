import React, { useState, useId } from 'react'

// The short words behind each (?) on the Cost tab. Plain words for a builder; Ryan checks them at QA.
export const TIP_TEXTS = {
  storeys: 'Count the floors above the ground. A basement or crawl space is not one of them.',
  floorArea: 'The finished floor area of the floors above ground, added up. Leave out the basement and the garage.',
  windows: 'How much window the house has compared with a typical house this size. Pick Typical if you are not sure.',
  comparedWith: 'The house your design is compared with. The difference shown is your design minus this house.',
  sre: 'Sensible recovery efficiency: how much of the heat in the stale air going out the ventilator moves into the fresh air coming in. A higher number saves more heat.',
  strapping: 'Thin wood strips fastened over the outside insulation. They hold the siding on and leave a small air gap behind it.',
  quantityLine: 'How much of the item the price is multiplied by, taken from the size of this house.',
  yourPrice: 'You typed this price in place of the one we found.',
}

// A (?) that shows its words on hover, focus or tap, and closes on Escape. term: a key of TIP_TEXTS; the
// trigger (focusable, but not a button, so it never reads as one of a question's answers) is described by the words, so a screen reader says them.
export default function Tip({ term }) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const text = TIP_TEXTS[term]
  const name = term === 'yourPrice' ? 'your price' : term.replace(/([A-Z])/g, ' $1').toLowerCase()
  return (
    <span className="cost-tip" data-open={open}>
      <span role="note" tabIndex={0} className="cost-tip-button" data-tip={term} aria-label={`What is this? (${name})`}
        aria-describedby={id} aria-expanded={open}
        onClick={() => setOpen((o) => !o)} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false)
          else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen((o) => !o) }
        }}>
        ?
      </span>
      <span id={id} role="tooltip" className="cost-tip-text">{text}</span>
    </span>
  )
}
