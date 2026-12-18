import React, { useState } from 'react'
import CategoryDetail from './CategoryDetail'
import { signedMoney, wordOf } from './format'

const HEADLINE_NOTE = 'Before HST. An estimate for comparing options, not a quote.'
const NONE_PICKED = 'Pick options on the Points tab to see what they change'

function Bar({ category }) {
  if (!category.bar) return null
  return (
    <span className="cost-bar-track" aria-hidden="true">
      <span className={`cost-bar${category.hollow ? ' cost-bar-hollow' : ''}`} style={{ '--share': category.share.value }} />
    </span>
  )
}

function CategoryRow({ category, open, onToggle, children }) {
  const detailId = `cost-detail-${category.id}`
  return (
    <li className={`cost-cat${open ? ' cost-cat-open' : ''}`}>
      <button type="button" className="cost-cat-row" aria-expanded={open} aria-controls={detailId} onClick={onToggle}>
        <span className="cost-cat-name">{wordOf(category.name)}</span>
        <Bar category={category} />
        <span className="cost-cat-figure">{signedMoney(category.figure, category.sign)}</span>
        <span className="cost-cat-sign">{wordOf(category.signWord)}</span>
      </button>
      <div id={detailId}>{open && children}</div>
    </li>
  )
}

const plain = (category, text) => (
  <li className="cost-cat-plain" key={category.id}>
    <span className="cost-cat-name">{wordOf(category.name)}</span>
    {text && <small>{text}</small>}
  </li>
)

// The result: the answer block, where the difference comes from, what is not picked or not costed, and the total.
// record: a costed house's record (only its display section is read). ownPrices: the builder's list; the two
// callbacks change it. stale: a newer costing is pending, so these figures are dimmed.
export default function Result({ record, stale = false, ownPrices = [], onOwnPricesChange = () => {}, onResetOwnPrices = () => {} }) {
  const [openId, setOpenId] = useState(null)
  const { display } = record
  const baseline = wordOf(display.baselineName)
  const { headline, categories, pickedCount } = display
  const same = headline.sign === 'same'
  const amountText = same ? '$0:' : signedMoney(headline.figure, headline.sign)
  const wordsLead = same ? 'the same as ' : `${wordOf(headline.signWord)} than `
  const wordsText = `${wordsLead}${baseline}`
  const count = wordOf(pickedCount)
  const picked = categories.filter((c) => c.status === 'costed' && c.picked)
  const notPicked = categories.filter((c) => c.status === 'costed' && !c.picked)
  const notCosted = categories.filter((c) => c.status !== 'costed')
  const inUse = wordOf(display.ownPricesInUse)

  return (
    <div className={`cost-result${stale ? ' cost-result-stale' : ''}`} data-testid="cost-result">
      <section className="cost-answer" aria-label="The difference">
        <h2 className="cost-answer-figure">
          <span className="cost-answer-amount" aria-hidden="true">{amountText}</span>{' '}
          <span className="cost-answer-words" aria-hidden="true">{wordsLead}<span>{baseline}</span></span>
          <span className="cost-answer-read">{`${amountText} ${wordsText}`}</span>
        </h2>
        <p className="cost-answer-note">{HEADLINE_NOTE}</p>
        {count === 0 ? <p className="cost-answer-basis">{NONE_PICKED}</p> : (
          <p className="cost-answer-basis">Based on the {count} {count === 1 ? 'thing' : 'things'} you've picked on the Points tab; anything not picked is taken as the same as {baseline}.</p>
        )}
      </section>

      {picked.length > 0 && (
        <section className="cost-group" aria-label="Where the difference comes from">
          <h3>Where the difference comes from</h3>
          <ul className="cost-cats">
            {picked.map((c) => (
              <CategoryRow key={c.id} category={c} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)}>
                <CategoryDetail detail={display.detail[c.id]} baselineName={baseline} ownPrices={ownPrices} onOwnPricesChange={onOwnPricesChange} />
              </CategoryRow>
            ))}
          </ul>
        </section>
      )}

      {notPicked.length > 0 && (
        <section className="cost-group" aria-label={`Not picked: the same as ${baseline}`}>
          <h3>Not picked: the same as {baseline}</h3>
          <ul className="cost-cats">{notPicked.map((c) => plain(c, c.note && wordOf(c.note)))}</ul>
        </section>
      )}

      {notCosted.length > 0 && (
        <section className="cost-group" aria-label="Not costed">
          <h3>Not costed</h3>
          <ul className="cost-cats">{notCosted.map((c) => plain(c, wordOf(c.reason)))}</ul>
        </section>
      )}

      <div className="cost-total" data-testid="cost-total">
        <span>Total</span>
        <strong>{signedMoney(headline.figure, headline.sign)}</strong>
        <span className="cost-cat-sign">{wordOf(headline.signWord)}</span>
      </div>

      {inUse > 0 && (
        <p className="cost-own-line">
          <span>{inUse} of your own prices in use</span> · <span>Kept in this browser</span> ·{' '}
          <button type="button" onClick={onResetOwnPrices}>Reset all</button>
        </p>
      )}
    </div>
  )
}
