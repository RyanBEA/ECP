import React from 'react'
import FieldGroup from './CostFieldGroup'
import Tip from './Tip'
import { ChartDots, Chevron, Info } from './icons'
import { baselineContents } from '../../costing/index.js'
import { QUESTION_FIELDS, isFixed, unanswered, partialHouseOf } from '../../costTab/houseAnswers'

// The questions, their words and the buttons each offers. Chrome only: any word that depends on the house
// comes from the words functions of src/costing/.
const QUESTIONS = {
  houseType: { label: 'Type', box: 1, options: [['singleDetached', 'Single detached'], ['rowEnd', 'Row end or semi'], ['rowMiddle', 'Row middle'], ['miniHome', 'Mini-home']] },
  storeys: { label: 'Storeys above ground', tip: 'storeys', box: 1, options: [[1, 'One'], [2, 'Two']] },
  sizeBand: { label: 'Floor area above ground', tip: 'floorArea', box: 1, options: [['under2000', 'Under 2,000 sq ft'], ['atLeast2000', '2,000 sq ft and over']] },
  windowsBand: { label: 'Windows', tip: 'windows', box: 1, options: [['fewer', 'Fewer'], ['typical', 'Typical'], ['more', 'More']] },
  foundation: { label: 'Foundation', box: 1, options: [['basement', 'Basement'], ['crawlSpace', 'Crawl space'], ['slab', 'Slab']] },
  heatPump: { label: 'Will you install a heat pump for space heating?', box: 2, options: [['no', 'No'], ['yes', 'Yes']] },
  baselineId: { label: 'Compared with', box: 3, options: [['codeMinimum', 'Code minimum'], ['typicalTier2', 'Typical Tier 2']] },
}
const MINI_HOME_SIZE = ['miniHome', 'Mini-home']

// The short names the placeholder's links use.
const LINK_NAMES = { houseType: 'Type', storeys: 'Storeys', sizeBand: 'Floor area', windowsBand: 'Windows', foundation: 'Foundation', heatPump: 'Heat pump', baselineId: 'Compared with' }

function Question({ field, answers, onAnswer, isNext, children }) {
  const q = QUESTIONS[field]
  const fixed = isFixed(answers, field)
  const options = fixed && field === 'sizeBand' ? [MINI_HOME_SIZE] : q.options
  const answered = answers[field] !== undefined
  return (
    <div className={`cost-q-row${isNext ? ' cost-q-is-next' : ''}`}>
    <div className="cost-q" id={`cost-q-${field}`} data-testid={`question-${field}`}
      data-answered={String(answered)} data-fixed={String(fixed)}>
      <span className={`cost-q-mark${answered ? ' cost-q-check' : ''}`} aria-hidden="true">{answered ? '✓' : ''}</span>
      <span className="cost-q-label">
        {field === 'baselineId' ? null : q.label}
        {q.tip && <Tip term={q.tip} />}
        {isNext && <span className="cost-q-next">Next</span>}
      </span>
      <div className="cost-q-buttons" data-cols={options.length} role="group" aria-label={q.label}>
        {options.map(([value, text]) => (
          <button
            key={String(value)} type="button" className="cost-q-button"
            aria-pressed={answers[field] === value} disabled={fixed}
            onClick={() => onAnswer(field, value)}
          >
            {text}
          </button>
        ))}
      </div>
      {field === 'heatPump' && <p className="cost-q-note"><Info />Doesn't change the costs on this tab.</p>}
      {children}
    </div>
    </div>
  )
}

// The three numbered boxes of questions. answers and onAnswer are App's; this holds no state. onDone, when given
// (the questions are reopened over a complete house), adds the Done button as the last child.
export default function HouseQuestions({ answers, onAnswer, onDone }) {
  const next = unanswered(answers)[0]
  const contents = baselineContents('typicalTier2', partialHouseOf(answers))
  const boxes = [
    { number: 1, title: 'House' },
    { number: 2, title: 'Heating' },
    { number: 3, title: 'Compared with' },
  ]
  return (
    <div className="cost-questions">
      {boxes.map(({ number, title }) => {
        const fields = QUESTION_FIELDS.filter((f) => QUESTIONS[f].box === number)
        const answered = fields.filter((f) => answers[f] !== undefined).length
        return (
          <FieldGroup key={number} number={number} title={title} titleTip={number === 3 ? <Tip term="comparedWith" /> : undefined} aside={`${answered} of ${fields.length}`}>
            {fields.map((field) => (
              <Question key={field} field={field} answers={answers} onAnswer={onAnswer} isNext={field === next}>
                {field === 'baselineId' && (
                  <details className="cost-baseline-contents">
                    <summary>What Typical Tier 2 includes<Chevron /></summary>
                    <ul>
                      {contents.map((c) => (
                        <li key={c.category}><strong>{c.name}</strong> <span>{c.description}</span></li>
                      ))}
                    </ul>
                  </details>
                )}
              </Question>
            ))}
          </FieldGroup>
        )
      })}
      {onDone && <button type="button" className="cost-done" onClick={onDone}>Done</button>}
    </div>
  )
}

// The dashed placeholder under the questions while any is unanswered: the questions left, as links.
export function CostPlaceholder({ answers, waiting = false }) {
  const left = waiting ? [] : unanswered(answers)
  const go = (field) => (e) => {
    e.preventDefault()
    const el = document.getElementById(`cost-q-${field}`)
    el?.scrollIntoView?.({ block: 'center' })
    el?.querySelector('button:not([disabled])')?.focus()
  }
  return (
    <div className={waiting ? 'cost-waiting' : 'cost-placeholder'}>
      <span className="cost-placeholder-icon"><ChartDots /></span>
      <div className="cost-placeholder-body">
      <h2>Your cost comparison</h2>
      {waiting ? null : <p>Shows here once all {QUESTION_FIELDS.length} questions are answered: what this design costs compared with the house you pick in 3, and where the difference comes from.</p>}
      {waiting ? (
        <p className="cost-placeholder-left" role="status" aria-live="polite">Working out the comparison.</p>
      ) : (
        <p className="cost-placeholder-left">
          <span>{left.length} to go:</span>
          {left.map((f) => (
            <a key={f} className="cost-left-chip" href={`#cost-q-${f}`} onClick={go(f)}>{LINK_NAMES[f]}</a>
          ))}
        </p>
      )}
      </div>
    </div>
  )
}
