import React, { useState, useEffect } from 'react'
import HouseQuestions, { CostPlaceholder } from './HouseQuestions'
import FoldedHouse from './FoldedHouse'
import { houseSummary } from '../../costing/index.js'
import { unanswered, houseDetailsOf } from '../../costTab/houseAnswers'

// The Cost tab's content: the house questions, folded into one line once all are answered. answers and onAnswer
// are App's (all cost state lives there); this holds only whether the builder has reopened the questions.
export default function CostTab({ answers = {}, onAnswer = () => {} }) {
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
    </div>
  )
}
