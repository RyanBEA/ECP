import React, { useState, useEffect } from 'react'
import HouseQuestions, { CostPlaceholder } from './HouseQuestions'
import FoldedHouse from './FoldedHouse'
import { houseSummary } from '../../costing/index.js'
import { unanswered, houseDetailsOf } from '../../costTab/houseAnswers'
import { useCosting } from './useCosting'
import Unavailable from './Unavailable'

// The Cost tab's content: the house questions, folded into one line once all are answered. answers and onAnswer
// are App's (all cost state lives there); this holds only whether the builder has reopened the questions.
// active: the Cost tab is showing; designPicks: from picksFromPoints; ownPrices: the builder's own prices.
export default function CostTab({ answers = {}, onAnswer = () => {}, active = true, designPicks = {}, ownPrices = [] }) {
  const { status, record, stale, retry } = useCosting({
    active, houseDetails: houseDetailsOf(answers), designPicks, baselineId: answers.baselineId ?? null, ownPrices,
  })
  const complete = unanswered(answers).length === 0
  const [reopened, setReopened] = useState(false)
  // An answer cleared while reopened (a mini-home changed to another type) leaves the questions open until all are answered again.
  useEffect(() => { if (!complete) setReopened(false) }, [complete])
  const folded = complete && !reopened

  return (
    <div className="cost-tab">
      {folded ? (
        <FoldedHouse summary={houseSummary(houseDetailsOf(answers))} onChange={() => setReopened(true)} />
      ) : (
        <>
          <section className="cost-intro">
            <h2>First, tell us about the house</h2>
            <p>Costs change a lot with the house, so we need these before showing any price. Your answers apply to both houses.</p>
            <span className="cost-house-graphic" aria-hidden="true" />
          </section>
          <HouseQuestions answers={answers} onAnswer={onAnswer} />
          {complete && reopened && (
            <button type="button" className="cost-done" onClick={() => setReopened(false)}>Done</button>
          )}
          {!complete && <CostPlaceholder answers={answers} />}
        </>
      )}
      {complete && <CostResult status={status} record={record} stale={stale} retry={retry} />}
    </div>
  )
}

// The result area. Task 16 replaces the stub below with the real result; it shows only the headline figure.
function CostResult({ status, record, stale, retry }) {
  if (status === 'unavailable') return <Unavailable onRetry={retry} />
  if (!record) return status === 'waiting' ? <div className="cost-result cost-result-waiting" aria-busy="true" /> : null
  const { figure, sign } = record.display.headline
  return <div className={`cost-result${stale ? ' cost-result-stale' : ''}`} data-testid="cost-result">{sign} {figure.value}</div>
}
