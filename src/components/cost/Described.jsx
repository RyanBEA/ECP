import React from 'react'
import Tip from './Tip'

// The (?) for the terms a builder may not know that a description from the costing can contain: SRE and strapping.
// Placed after the description; it renders nothing when the description has neither term.
export default function Described({ text }) {
  if (typeof text !== 'string') return null
  return (
    <>
      {/\bSRE\b/.test(text) && <Tip term="sre" />}
      {/strapping/i.test(text) && <Tip term="strapping" />}
    </>
  )
}
