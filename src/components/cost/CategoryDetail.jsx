import React, { useState } from 'react'
import OwnPrices from './OwnPrices'
import Tip from './Tip'
import YourPriceTag, { TipOnce } from './YourPriceTag'
import Described from './Described'
import { Chevron, Pencil } from './icons'
import { money, money2, signedMoney, signedMoney2, perUnit, wordOf } from './format'

const Mark = YourPriceTag

// A figure and, hidden from the eye and heard by a screen reader, its sign word (the signed figure says it already).
const Signed = ({ figure, word }) => <>{figure}<span className="cost-sr-only"> {wordOf(word)}</span></>

// The phone's written subtraction shows its figures in their own boxes. The sign and "$" sit outside the box so the figure
// is not a second exact copy of the one in the panel's cells.
const Written = ({ figure }) => {
  const at = figure.indexOf('$') + 1
  return <span className="cost-written-val">{figure.slice(0, at)}<span>{figure.slice(at)}</span></span>
}

const HouseKey = ({ hollow }) => <span className={`cost-house-square${hollow ? ' cost-house-square-hollow' : ''}`} aria-hidden="true" />

function Totals({ detail, baselineName }) {
  const { totals, quantityLine, split } = detail
  const difference = signedMoney(totals.difference, totals.sign)
  return (
    <section className="cost-totals cost-panel" aria-label="Totals for this category">
      <h4 className="cost-panel-title">Totals for this category</h4>
      <p className="cost-totals-written">
        <span className="cost-written-line"><span><HouseKey />This design</span> <span className="cost-written-fig"><Written figure={money(totals.design)} /><Mark on={totals.ownPrice.design} group="written" /></span></span>{' '}
        <span className="cost-written-line cost-written-minus"><span>{'\u2212'} <HouseKey hollow />{baselineName}</span> <span className="cost-written-fig"><Written figure={money(totals.baseline)} /><Mark on={totals.ownPrice.baseline} group="written" /></span></span>{' '}
        <span className="cost-written-line cost-written-diff"><span className="cost-written-equals">=</span> <Written figure={difference} /> <span className="cost-sr-only">{wordOf(totals.signWord)}</span></span>
      </p>
      <div className="cost-sum">
        <div className="cost-sum-cell">
          <span className="cost-sum-who"><HouseKey />This design</span>
          <span className="cost-sum-val">{money(totals.design)}</span><Mark on={totals.ownPrice.design} />
        </div>
        <span className="cost-sum-op" aria-hidden="true">{'\u2212'}</span>
        <div className="cost-sum-cell">
          <span className="cost-sum-who"><HouseKey hollow />{baselineName}</span>
          <span className="cost-sum-val">{money(totals.baseline)}</span><Mark on={totals.ownPrice.baseline} />
        </div>
        <span className="cost-sum-op" aria-hidden="true">=</span>
        <div className="cost-sum-cell cost-sum-diff">
          <span className="cost-sum-who">Difference</span>
          <span className="cost-sum-val"><Signed figure={difference} word={totals.signWord} /></span>
        </div>
      </div>
      {quantityLine && <small className="cost-quantity">{quantityLine.text}<Tip term="quantityLine" /></small>}
      {split.available ? (
        <dl className="cost-split cost-split-row">
          {['material', 'labour'].map((part) => (
            <div key={part}>
              <dt>{part === 'material' ? 'Material' : 'Labour'}</dt>
              <dd>
                <Signed figure={signedMoney(split[part], split.signs[part].sign)} word={split.signs[part].signWord} />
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
    <tr className="cost-change-row">
      <td className="cost-change-desc">
        {change ? `${row.baselineDescription} \u2192 ${row.designDescription}` : row.description}
        <Described text={change ? `${row.baselineDescription} ${row.designDescription}` : row.description} />
        {row.onlyIn && <small> only in {row.onlyIn === 'design' ? 'this design' : baselineName}</small>}
        <Mark on={row.ownPrice.design || row.ownPrice.baseline} />
      </td>
      <td className="cost-unit-diff">{signedMoney2(row.unitDifference, row.sign)}{perUnit(row.unitDifference.unit)}</td>
      <td className="cost-row-total"><Signed figure={signedMoney(row.difference, row.sign)} word={row.signWord} /></td>
    </tr>
  )
}

function WhatChanged({ madeOf, unchangedWords, baselineName }) {
  // "Per sq ft" when every row is priced per square foot; otherwise each row's own unit follows its figure.
  const perSqft = madeOf.rows.every((row) => row.unitDifference.unit === '$/sqft')
  return (
    <section className="cost-what-changed cost-panel" aria-label="What changed">
      <h4 className="cost-panel-title">What changed</h4>
      {madeOf.rows.length > 0 && (
      <table className="cost-layers">
        <thead>
          <tr>
            <th scope="col">Layer</th>
            <th scope="col" className="cost-rate">{perSqft ? 'Per sq ft' : 'Per unit'}</th>
            <th scope="col" className="cost-total-col">Total</th>
          </tr>
        </thead>
        <tbody>{madeOf.rows.map((row) => <Row key={`${row.slot}-${row.instance ?? 0}`} row={row} baselineName={baselineName} />)}</tbody>
      </table>
      )}
      {madeOf.unchanged.length > 0 && (
        <details className="cost-unchanged">
          <summary><Chevron />{wordOf(unchangedWords)}</summary>
          <ul>{madeOf.unchanged.map((u) => <li key={`${u.slot}-${u.instance ?? 0}`}>{u.description}</li>)}</ul>
        </details>
      )}
    </section>
  )
}

// One opened category (its two houses are in the row's head above it): totals, what changed, and the builder's own prices. detail: display.detail[id].
export default function CategoryDetail({ detail, baselineName, ownPrices, onOwnPricesChange }) {
  const [editing, setEditing] = useState(false)
  if (detail.nothingPriced) {
    return <div className="cost-detail" data-testid="category-detail"><p>{wordOf(detail.nothingPricedWords)}</p></div>
  }
  return (
    <div className="cost-detail" data-testid="category-detail">
      <TipOnce.Provider value={{}}>
      <Totals detail={detail} baselineName={baselineName} />
      <WhatChanged madeOf={detail.madeOf} unchangedWords={detail.unchangedWords} baselineName={baselineName} />
      <button type="button" className="cost-own-toggle" aria-expanded={editing} onClick={() => setEditing((e) => !e)}><Pencil />Use my own prices</button>
      {editing && <OwnPrices prices={detail.prices} baselineName={baselineName} ownPrices={ownPrices} onChange={onOwnPricesChange} />}
      </TipOnce.Provider>
    </div>
  )
}
