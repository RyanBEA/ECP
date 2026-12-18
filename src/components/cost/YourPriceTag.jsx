import React, { createContext, useContext, useId } from 'react'
import Tip from './Tip'
import { Pencil } from './icons'

// An opened category gives its tags one holder; only the first tag drawn takes the (?), so the page does not repeat it.
export const TipOnce = createContext(null)

// The "your price" tag: a pencil and the words, and (for the first one in a category) the (?).
// group: the phone's written subtraction is a second drawing of the same totals (only one of the two shows), so it keeps its own first tag.
export default function YourPriceTag({ on = true, group = 'main' }) {
  const once = useContext(TipOnce)
  const id = useId()
  if (!on) return null
  // The first tag to draw claims the (?) by its id, so drawing it twice (as a development build does) changes nothing.
  if (once && once[group] === undefined) once[group] = id
  const withTip = Boolean(once) && once[group] === id
  return <><span className="cost-your-price"><Pencil />your price</span>{withTip && <Tip term="yourPrice" />}</>
}
