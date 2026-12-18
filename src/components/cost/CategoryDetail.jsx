import React, { useState } from 'react'
import OwnPrices from './OwnPrices'
import Tip from './Tip'
import Described from './Described'
import { money, money2, signedMoney, signedMoney2, perUnit, wordOf } from './format'

const Mark = ({ on }) => (on ? <><span className="cost-your-price">your price</span><Tip term="yourPrice" /></> : null)

// The two houses, each with its words (and what a level-only wall was costed as).
function Houses({ detail, baselineName }) {
  return (
    <div className="cost-houses">
      {[['design', 'This design', 'cost-house-square'], ['baseline', baselineName, 'cost-house-square cost-house-square-hollow']].map(([house, label, square]) => (
        <div className="cost-house-line" key={house}>
          <span className={square} aria-hidden="true" />
          <div>
            <strong>{label}</strong>
            <div>{detail.pickDescriptions[house]}<Described text={detail.pickDescriptions[house]} /></div>
            {detail.costedAs?.[house] && <small>{detail.costedAs[house]}</small>}
          </div>
        </div>
      ))}
    </div>
  )
}

function Totals({ detail, baselineName }) {
  const { totals, quantityLine, split } = detail
  return (
    <section className="cost-totals" aria-label="Totals for this category">
      <h4>Totals for this category</h4>
      <p className="cost-totals-written">
        This design {money(totals.design)}<Mark on={totals.ownPrice.design} /> {'\u2212'} {baselineName} {money(totals.baseline)}<Mark on={totals.ownPrice.baseline} /> = {signedMoney(totals.difference, totals.sign)} {wordOf(totals.signWord)}
      </p>
      <dl>
        <div><dt>This design</dt><dd>{money(totals.design)}<Mark on={totals.ownPrice.design} /></dd></div>
        <div><dt>{baselineName}</dt><dd>{money(totals.baseline)}<Mark on={totals.ownPrice.baseline} /></dd></div>
        <div className="cost-totals-difference"><dt>Difference</dt><dd>{signedMoney(totals.difference, totals.sign)} {wordOf(totals.signWord)}</dd></div>
      </dl>
      {quantityLine && <small className="cost-quantity">{quantityLine.text}<Tip term="quantityLine" /></small>}
      {split.available ? (
        <dl className="cost-split">
          {['material', 'labour'].map((part) => (
            <div key={part}>
              <dt>{part === 'material' ? 'Material' : 'Labour'}</dt>
              <dd>
                {signedMoney(split[part], split.signs[part].sign)} {wordOf(split.signs[part].signWord)}
                <Mark on={split.ownPrice[part].design || split.ownPrice[part].baseline} />
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <small className="cost-split-reason">{split.reason}</small>
      )}
    </section>
  )
}

function Row({ row, baselineName }) {
  const change = row.onlyIn === null && row.baselineDescription !== row.designDescription
  return (
    <li className="cost-change-row">
      <span className="cost-change-desc">
        {change ? `${row.baselineDescription} \u2192 ${row.designDescription}` : row.description}
        <Described text={change ? `${row.baselineDescription} ${row.designDescription}` : row.description} />
        {row.onlyIn && <small> only in {row.onlyIn === 'design' ? 'this design' : baselineName}</small>}
        <Mark on={row.ownPrice.design || row.ownPrice.baseline} />
      </span>
      <span className="cost-unit-diff">{signedMoney2(row.unitDifference, row.sign)}{perUnit(row.unitDifference.unit)}</span>
      <span className="cost-row-total">{signedMoney(row.difference, row.sign)} {wordOf(row.signWord)}</span>
    </li>
  )
}

function WhatChanged({ madeOf, baselineName }) {
  return (
    <section className="cost-what-changed" aria-label="What changed">
      <h4>What changed</h4>
      <ul>{madeOf.rows.map((row) => <Row key={`${row.slot}-${row.instance ?? 0}`} row={row} baselineName={baselineName} />)}</ul>
      {madeOf.unchanged.length > 0 && (
        <details className="cost-unchanged">
          <summary>{madeOf.unchanged.length} the same in both houses</summary>
          <ul>{madeOf.unchanged.map((u) => <li key={`${u.slot}-${u.instance ?? 0}`}>{u.description}</li>)}</ul>
        </details>
      )}
    </section>
  )
}

// One opened category: its two houses, totals, what changed, and the builder's own prices. detail: display.detail[id].
export default function CategoryDetail({ detail, baselineName, ownPrices, onOwnPricesChange }) {
  const [editing, setEditing] = useState(false)
  if (detail.nothingPriced) {
    return <div className="cost-detail" data-testid="category-detail"><p>{wordOf(detail.nothingPricedWords)}</p></div>
  }
  return (
    <div className="cost-detail" data-testid="category-detail">
      <Houses detail={detail} baselineName={baselineName} />
      <Totals detail={detail} baselineName={baselineName} />
      <WhatChanged madeOf={detail.madeOf} baselineName={baselineName} />
      <button type="button" className="cost-own-toggle" aria-expanded={editing} onClick={() => setEditing((e) => !e)}>Use my own prices</button>
      {editing && <OwnPrices prices={detail.prices} baselineName={baselineName} ownPrices={ownPrices} onChange={onOwnPricesChange} />}
    </div>
  )
}
