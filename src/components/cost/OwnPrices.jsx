import React, { useState, useEffect, useId } from 'react'
import { typedFor, setTyped } from '../../costTab/ownPriceList'
import { money2, perUnit, wordOf } from './format'
import YourPriceTag from './YourPriceTag'
import { Pencil } from './icons'
import Described from './Described'

// What a typed text means: undefined for an empty field (clears it), a number of 0 or more, or null for text that is not one.
export function parsePrice(text) {
  if (text.trim() === '') return undefined
  const n = Number(text)
  return Number.isFinite(n) && n >= 0 ? n : null
}

const today = () => new Date().toISOString().slice(0, 10)

// One typeable price per unit, the unit beside the field. Keeps its own text so "4." survives typing.
function PriceField({ itemId, name, unit, value, onCommit }) {
  const id = useId()
  const [text, setText] = useState(value === undefined ? '' : String(value))
  const [bad, setBad] = useState(false)
  // A price changed from outside (Reset all) shows in the field.
  useEffect(() => {
    setText((shown) => (parsePrice(shown) === value || (value === undefined && parsePrice(shown) === null) ? shown : value === undefined ? '' : String(value)))
  }, [value])
  const change = (e) => {
    const next = e.target.value
    setText(next)
    const n = parsePrice(next)
    setBad(n === null)
    if (n === null || (n === undefined && value === undefined)) return
    onCommit(n)
  }
  return (
    <div className="cost-price-field">
      <span className="cost-price-field-name" id={`${id}-name`}>{name}</span>
      <input type="text" inputMode="decimal" value={text} onChange={change}
        aria-labelledby={`${itemId} ${id}-name`} aria-describedby={`${id}-unit${bad ? ` ${id}-bad` : ''}`} aria-invalid={bad || undefined} />
      <span className="cost-price-unit" id={`${id}-unit`}>{unit}</span>
      {bad && <small className="cost-own-warning" id={`${id}-bad`}>Type a number of 0 or more</small>}
    </div>
  )
}

// Items with a typed price come first; the rest keep the record's order. Display order only.
const rank = (price) => (price.own !== undefined ? 0 : 1)

const housesWords = (houses, baselineName) => {
  if (houses.length > 1) return 'both houses'
  return houses[0] === 'design' ? 'this design' : baselineName
}

// "Use my own prices": every item of the category in both houses, material and labour (or a total) typeable per
// unit. prices: the category's display prices; ownPrices: the builder's list; onChange(nextList).
export default function OwnPrices({ prices, baselineName, ownPrices, onChange }) {
  const base = useId()
  return (
    <div className="cost-own-prices cost-own-panel" data-testid="own-prices">
      <h4 className="cost-own-title"><Pencil />Your prices</h4>
      {prices.map((price, n) => ({ price, n })).sort((a, b) => rank(a.price) - rank(b.price) || a.n - b.n).map(({ price, n }) => {
        const itemId = `${base}-${n}`
        const perInch = price.perInch
        const split = perInch ? Boolean(perInch.material) : price.material !== undefined
        const unit = perUnit((perInch ? perInch.used : price.used).unit)
        const typed = typedFor(ownPrices, price)
        // The price we found per unit (per inch for a fill priced by depth), and, where the item has a split, the
        // material and labour in use per unit: what a typed price replaces, and what stays when one part is typed.
        const found = perInch ? perInch.returned : price.returned
        const inUse = split ? (perInch ? { material: perInch.material, labour: perInch.labour } : { material: price.material, labour: price.labour }) : null
        const commit = (field) => (number) => onChange(setTyped(ownPrices, { option: price.option, context: price.context, unit: (perInch ? perInch.used : price.used).unit }, field, number, today()))
        const fields = split ? ['material', 'labour'] : ['total']
        return (
          <div className="cost-own-row" key={price.key}>
            <div className="cost-own-head">
              <span className="cost-own-desc" id={itemId}>{price.description}</span><Described text={price.description} />
              <small>{housesWords(price.houses, wordOf(baselineName))}</small>
              <YourPriceTag on={price.own !== undefined} />
            </div>
            <div className="cost-own-fields">
              {fields.map((field) => (
                <PriceField key={field} itemId={itemId} name={field[0].toUpperCase() + field.slice(1)}
                  unit={unit} value={typed?.[field]} onCommit={commit(field)} />
              ))}
            </div>
            <div className="cost-own-found">
            {found && <small className="cost-own-returned">Price we found: {money2(found)}{perUnit(found.unit)}</small>}
            {inUse && (
              <small className="cost-own-in-use">
                In use: {['material', 'labour'].map((field, i) => (
                  <React.Fragment key={field}>
                    {i > 0 && ' · '}
                    {field === 'material' ? 'Material' : 'Labour'} {money2(inUse[field])}{perUnit(inUse[field].unit)}
                    {price.own?.value?.[field] !== undefined && ' (your price)'}
                  </React.Fragment>
                ))}
              </small>
            )}
            {price.noEstimate && <small className="cost-own-returned">No price found</small>}
            </div>
            {price.ownIgnored && <small className="cost-own-warning" role="status">{wordOf(price.ownIgnored)}</small>}
          </div>
        )
      })}
    </div>
  )
}
