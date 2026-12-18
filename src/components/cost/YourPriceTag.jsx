import React from 'react'
import Tip from './Tip'
import { Pencil } from './icons'

// The "your price" tag: a pencil and the words, and (when tip is set) the (?). An opened category sets it on the first tag
// it draws, so the page does not repeat the (?).
export default function YourPriceTag({ on = true, tip = false }) {
  if (!on) return null
  return <><span className="cost-your-price"><Pencil />your price</span>{tip && <Tip term="yourPrice" />}</>
}
