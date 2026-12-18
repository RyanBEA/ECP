import React, { useState } from 'react'
import OwnPrices from './OwnPrices'
import Tip from './Tip'
import YourPriceTag from './YourPriceTag'
import Described from './Described'
import { Chevron, Pencil } from './icons'
import { money, money2, signedMoney, signedMoney2, perUnit, wordOf } from './format'

const Mark = YourPriceTag

// The first "your price" tag drawn takes the (?), so the page does not repeat it. The phone's written subtraction is a
// second drawing of the same totals (only one of the two shows), so it has its own first tag.
// -> { written: 'design' | 'baseline' | undefined, main: the key of the first tag in the totals, split and rows }
function tipAtOf({ totals, split, madeOf }) {
  const written = totals.ownPrice.design ? 'design' : totals.ownPrice.baseline ? 'baseline' : undefined
  const candidates = [
    ['sumDesign', totals.ownPrice.design],
    ['sumBaseline', totals.ownPrice.baseline],
    ...(split.available ? ['material', 'labour'].map((part) => [`split-${part}`, split.ownPrice[part].design || split.ownPrice[part].baseline]) : []),
    ...madeOf.rows.map((row) => [`${row.slot}-${row.instance ?? 0}`, row.ownPrice.design || row.ownPrice.baseline]),
  ]
  return { written, main: candidates.find(([, on]) => on)?.[0] }
}

// A figure and, hidden from the eye and heard by a screen reader, its sign word (the signed figure says it already).
const Signed = ({ figure, word }) => <>{figure}<span className="cost-sr-only"> {wordOf(word)}</span></>

// The phone's written subtraction shows its figures in their own boxes. The sign and "$" sit outside the box so the figure
// is not a second exact copy of the one in the panel's cells.
const Written = ({ figure }) => {
  const at = figure.indexOf('$') + 1
  return <span className="cost-written-val">{figure.slice(0, at)}<span>{figure.slice(at)}</span></span>
}

const HouseKey = ({ hollow }) => <span className={`cost-house-square${hollow ? ' cost-house-square-hollow' : ''}`} aria-hidden="true" />

function Totals({ detail, baselineName, tipAt }) {
  const { totals, quantityLine, split } = detail
  const difference = signedMoney(totals.difference, totals.sign)
  return (
    <section className="cost-totals cost-box" aria-label="Totals for this category">
      <h4 className="cost-box-title">Totals for this category</h4>
      <p className="cost-totals-written">
        <span className="cost-written-line"><span><HouseKey />This design</span> <span className="cost-written-fig"><Written figure={money(totals.design)} /><Mark on={totals.ownPrice.design} tip={tipAt.written === 'design'} /></span></span>{' '}
        <span className="cost-written-line cost-written-minus"><span>{'\u2212'} <HouseKey hollow />{baselineName}</span> <span className="cost-written-fig"><Written figure={money(totals.baseline)} /><Mark on={totals.ownPrice.baseline} tip={tipAt.written === 'baseline'} /></span></span>{' '}
        <span className="cost-written-line cost-written-diff"><span className="cost-sr-only">=</span> <Written figure={difference} /> <span className="cost-sr-only">{wordOf(totals.signWord)}</span> <span className="cost-written-label">Difference</span></span>
      </p>
      <div className="cost-sum">
        <div className="cost-sum-cell">
          <span className="cost-sum-who"><HouseKey />This design</span>
          <span className="cost-sum-valrow"><span className="cost-sum-val">{money(totals.design)}</span><Mark on={totals.ownPrice.design} tip={tipAt.main === 'sumDesign'} /></span>
        </div>
        <span className="cost-sum-op" aria-hidden="true">{'\u2212'}</span>
        <div className="cost-sum-cell">
          <span className="cost-sum-who"><HouseKey hollow />{baselineName}</span>
          <span className="cost-sum-valrow"><span className="cost-sum-val">{money(totals.baseline)}</span><Mark on={totals.ownPrice.baseline} tip={tipAt.main === 'sumBaseline'} /></span>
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
                <Mark on={split.ownPrice[part].design || split.ownPrice[part].baseline} tip={tipAt.main === `split-${part}`} />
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

function Row({ row, baselineName, tip }) {
  const words = row.changeWords ?? row.description
  return (
    <tr className="cost-change-row">
      <td className="cost-change-desc">
        {row.layerName && <><b className="cost-layer-name">{row.layerName}:</b>{' '}</>}
        {words}
        <Described text={row.description} />
        {row.onlyIn && <small> only in {row.onlyIn === 'design' ? 'this design' : baselineName}</small>}
        <Mark on={row.ownPrice.design || row.ownPrice.baseline} tip={tip} />
      </td>
      <td className="cost-unit-diff">{signedMoney2(row.unitDifference, row.sign)}{perUnit(row.unitDifference.unit)}</td>
      <td className="cost-row-total"><Signed figure={signedMoney(row.difference, row.sign)} word={row.signWord} /></td>
    </tr>
  )
}

function WhatChanged({ madeOf, unchangedWords, baselineName, tipAt }) {
  // "Per sq ft" when every row is priced per square foot; otherwise each row's own unit follows its figure.
  const perSqft = madeOf.rows.every((row) => row.unitDifference.unit === '$/sqft')
  return (
    <section className="cost-what-changed cost-box" aria-label="What changed">
      <h4 className="cost-box-title">What changed</h4>
      {madeOf.rows.length > 0 && (
      <table className="cost-layers">
        <thead>
          <tr>
            <th scope="col">Layer</th>
            <th scope="col" className="cost-rate">{perSqft ? 'Per sq ft' : 'Per unit'}</th>
            <th scope="col" className="cost-total-col">Total</th>
          </tr>
        </thead>
        <tbody>{madeOf.rows.map((row) => <Row key={`${row.slot}-${row.instance ?? 0}`} row={row} baselineName={baselineName} tip={tipAt === `${row.slot}-${row.instance ?? 0}`} />)}</tbody>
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
  const tipAts = tipAtOf(detail)
  return (
    <div className="cost-detail" data-testid="category-detail">
      <Totals detail={detail} baselineName={baselineName} tipAt={tipAts} />
      <WhatChanged madeOf={detail.madeOf} unchangedWords={detail.unchangedWords} baselineName={baselineName} tipAt={tipAts.main} />
      <button type="button" className="cost-own-toggle" aria-expanded={editing} onClick={() => setEditing((e) => !e)}><Pencil />Use my own prices</button>
      {editing && <OwnPrices prices={detail.prices} baselineName={baselineName} ownPrices={ownPrices} onChange={onOwnPricesChange} />}
    </div>
  )
}
