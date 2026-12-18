import React, { useState } from 'react'
import CategoryDetail from './CategoryDetail'
import Described from './Described'
import { Chevron, Pencil } from './icons'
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

// The right-hand column: the figure, its sign word (heard by screen readers, not shown; the signed figure says it), and (for a picked row) the share bar under them.
function Money({ figure, signWord, bar }) {
  return (
    <span className="cost-money">
      <span className="cost-money-line">
        <span className="cost-cat-figure">{figure}</span>
        {signWord && <span className="cost-sr-only">{signWord}</span>}
      </span>
      {bar}
    </span>
  )
}

// costedAs: what a level-only pick was costed as. It and the (?) for SRE or strapping show only while the row is open (they used to sit in the detail).
function CategoryRow({ category, descriptions, costedAs, baselineName, open, onToggle, children }) {
  const detailId = `cost-detail-${category.id}`
  return (
    <li className={`cost-cat${open ? ' cost-cat-open cost-cat-open-wrap' : ''}`}>
      <button type="button" className="cost-cat-row" aria-expanded={open} aria-controls={detailId} onClick={onToggle}>
        <Chevron open={open} className="cost-chev" data-open={String(open)} />
        <span className="cost-cat-name">{wordOf(category.name)}</span>
        <Money figure={signedMoney(category.figure, category.sign)} signWord={wordOf(category.signWord)} bar={<Bar category={category} />} />
      </button>
      <dl className="cost-cat-spec">
        <dt><span className="cost-house-square" aria-hidden="true" />This design:</dt>
        <dd>{descriptions.design}{open && <Described text={descriptions.design} />}{open && costedAs?.design && <small className="cost-costed-as">{costedAs.design}</small>}</dd>
        <dt><span className="cost-house-square cost-house-square-hollow" aria-hidden="true" />{baselineName}:</dt>
        <dd>{descriptions.baseline}{open && <Described text={descriptions.baseline} />}{open && costedAs?.baseline && <small className="cost-costed-as">{costedAs.baseline}</small>}</dd>
      </dl>
      <div id={detailId} className="cost-cat-detail">{open && children}</div>
    </li>
  )
}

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
  const onlyHeatedVolume = notCosted.every((c) => c.id === 'heatedVolume')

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

      <div className="cost-breakdown">
        {picked.length > 0 && (
          <section className="cost-group" aria-label="Where the difference comes from">
            <h3 className="cost-breakdown-title">Where the difference comes from</h3>
            <ul className="cost-cats">
              {picked.map((c) => (
                <CategoryRow key={c.id} category={c} descriptions={display.detail[c.id].pickDescriptions} costedAs={display.detail[c.id].costedAs} baselineName={baseline} open={openId === c.id} onToggle={() => setOpenId(openId === c.id ? null : c.id)}>
                  <CategoryDetail detail={display.detail[c.id]} baselineName={baseline} ownPrices={ownPrices} onOwnPricesChange={onOwnPricesChange} />
                </CategoryRow>
              ))}
            </ul>
          </section>
        )}

        {notPicked.length > 0 && (
          <section className="cost-unpicked" aria-label={`Not picked: the same as ${baseline}`}>
            <h3><b>Not picked:</b> the same as {baseline}</h3>
            <ul className="cost-cats">
              {notPicked.map((c) => (
                <li className="cost-cat-plain" key={c.id}>
                  <span className="cost-cat-name">{wordOf(c.name)}{c.note && <small>{wordOf(c.note)}</small>}</span>
                  <Money figure={signedMoney(c.figure, c.sign)} signWord={wordOf(c.signWord)} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {notCosted.length > 0 && (
          <section className="cost-uncosted" aria-label="Not costed">
            {!onlyHeatedVolume && <h3>Not costed</h3>}
            <ul className="cost-cats">
              {notCosted.map((c) => (
                <li className="cost-cat-plain" key={c.id}>
                  <span className="cost-cat-name">{wordOf(c.name)}</span>
                  <span className="cost-uncosted-tag">{wordOf(c.reason)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="cost-total" data-testid="cost-total">
          <span className="cost-total-label">Total compared with {baseline}</span>
          <Money figure={signedMoney(headline.figure, headline.sign)} signWord={wordOf(headline.signWord)} />
        </div>

        {inUse > 0 && (
          <p className="cost-own-line">
            <Pencil />
            <span className="cost-own-count">
              <span className="cost-sr-only">{inUse} of your own prices in use</span>
              <span aria-hidden="true"><b>{inUse}</b> of your own prices in use</span>
            </span>
            <span className="cost-own-kept">Kept in this browser</span>
            <button type="button" onClick={onResetOwnPrices}>Reset all</button>
          </p>
        )}
      </div>

      <p className="cost-result-foot">Costs are not printed.</p>
    </div>
  )
}
