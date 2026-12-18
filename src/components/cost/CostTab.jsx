import React, { useState, useEffect, useRef, useMemo } from 'react'
import HouseQuestions, { CostPlaceholder } from './HouseQuestions'
import FoldedHouse from './FoldedHouse'
import { houseSummary, baselineName } from '../../costing/index.js'
import { unanswered, houseDetailsOf } from '../../costTab/houseAnswers'
import { useCosting } from './useCosting'
import { picksFromPoints } from '../../costTab/picksFromPoints'
import Unavailable from './Unavailable'
import Result from './Result'
import HouseGraphic from './HouseGraphic'

// The Cost tab's content: the house questions, folded into one line once all are answered. answers and onAnswer
// are App's (all cost state lives there); this holds only whether the builder has reopened the questions.
// active: the Cost tab is showing; designPicks: from picksFromPoints; ownPrices: the builder's own prices, in the
// costHouse input shape, changed through onOwnPricesChange(nextList) and cleared by onResetOwnPrices.
export default function CostTab({ answers = {}, onAnswer = () => {}, active = true, designPicks = {}, ownPrices = [], onOwnPricesChange = () => {}, onResetOwnPrices = () => {} }) {
  const complete = unanswered(answers).length === 0
  // Costing runs only once every question is answered, the heat pump included; the heat pump is never sent.
  const { status, record, stale, retry } = useCosting({
    active, houseDetails: complete ? houseDetailsOf(answers) : null, designPicks, baselineId: answers.baselineId ?? null, ownPrices,
  })
  const [reopened, setReopened] = useState(false)
  // An answer cleared while reopened (a mini-home changed to another type) leaves the questions open until all are answered again.
  useEffect(() => { if (!complete) setReopened(false) }, [complete])
  const folded = complete && !reopened

  // Focus follows a fold or an unfold made here (the last answer, Done, Change): to Change on the folded line, or to
  // the first question's first button. Opening the tab already folded takes no focus.
  const root = useRef(null)
  const change = useRef(null)
  const wasFolded = useRef(folded)
  useEffect(() => {
    if (wasFolded.current === folded) return
    wasFolded.current = folded
    if (folded) change.current?.focus()
    else root.current?.querySelector('.cost-q-button:not(:disabled)')?.focus()
  }, [folded])

  return (
    <div className="cost-tab" ref={root}>
      {folded ? (
        <FoldedHouse summary={houseSummary(houseDetailsOf(answers), { heatPump: answers.heatPump, baselineName: baselineName(answers.baselineId) })} answers={answers} onChange={() => setReopened(true)} changeRef={change} />
      ) : (
        <>
          <section className="cost-intro">
            <div className="cost-intro-text">
              <h2>First, tell us about the house</h2>
              <p>Costs change a lot with the house, so we need these before showing any price. Your answers apply to both houses.</p>
            </div>
            <figure className="cost-house-graphic cost-graphic-panel">
              <HouseGraphic answers={answers} />
              <figcaption>Builds up as you answer</figcaption>
            </figure>
          </section>
          <HouseQuestions answers={answers} onAnswer={onAnswer} onDone={complete && reopened ? () => setReopened(false) : undefined} />
          {!complete && <CostPlaceholder answers={answers} />}
        </>
      )}
      {complete && <CostResult status={status} record={record} stale={stale} retry={retry} ownPrices={ownPrices}
        onOwnPricesChange={onOwnPricesChange} onResetOwnPrices={onResetOwnPrices} />}
    </div>
  )
}

// The Cost tab from the Points tab's picks: the picks are read here, inside the Cost tab's error boundary, so a
// throw while reading them cannot reach the Points tab. selections and wallSelection are App's Points state.
export function CostTabFromPoints({ selections, wallSelection, ...props }) {
  const designPicks = useMemo(() => picksFromPoints({ selections, wallSelection }), [selections, wallSelection])
  return <CostTab {...props} designPicks={designPicks} />
}

// The result area: the unavailable words, the placeholder while a first costing waits, or the result.
function CostResult({ status, record, stale, retry, ownPrices, onOwnPricesChange, onResetOwnPrices }) {
  if (status === 'unavailable') return <Unavailable onRetry={retry} />
  if (!record) return status === 'waiting' ? <CostPlaceholder answers={{}} waiting /> : null
  return <Result record={record} stale={stale} ownPrices={ownPrices} onOwnPricesChange={onOwnPricesChange} onResetOwnPrices={onResetOwnPrices} />
}
