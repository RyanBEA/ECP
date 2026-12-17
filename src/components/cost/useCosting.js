import { useState, useEffect, useRef, useCallback } from 'react'
import { costHouse, CostSystemUnreachableError } from '../../costing/index.js'

// How long the answers must hold still before costing runs, so a run of taps costs once (Cost tab design 7.3).
// A built-in value of the screen, not a cost figure: it lives here rather than in data/cost/*.yaml.
export const COSTING_PAUSE_MS = 300

// Runs costHouse when the Cost tab is showing and every answer is present, after the pause, and applies only the
// latest call's result (an earlier call arriving late is dropped). Returns
// { status: 'idle' | 'waiting' | 'ready' | 'unavailable', record, stale, retry }:
//  - record is the latest record shown; while a newer costing is pending it stays, with stale true.
//  - an answer going unanswered clears the record and nothing runs (ADR 0017).
//  - CostSystemUnreachableError gives 'unavailable'; any change or retry() tries again.
//  - any other rejection is a programming error: it is thrown into rendering, to the nearest error boundary.
export function useCosting({ active, houseDetails, designPicks, baselineId, ownPrices }) {
  const [state, setState] = useState({ status: 'idle', record: null })
  const [attempt, setAttempt] = useState(0)
  const [, setCrash] = useState(null)
  const costedKey = useRef(null) // the inputs the shown record was costed from
  const costedRecord = useRef(null)
  const retried = useRef(0)

  const answered = Boolean(houseDetails) && baselineId !== null && baselineId !== undefined
  const key = answered ? JSON.stringify({ houseDetails, designPicks, baselineId, ownPrices }) : null
  const inputs = useRef(null)
  inputs.current = { houseDetails, designPicks, baselineId, ownPrices: ownPrices ?? [] }

  useEffect(() => {
    if (key === null) {
      costedKey.current = null
      costedRecord.current = null
      setState((s) => (s.status === 'idle' && s.record === null ? s : { status: 'idle', record: null }))
      return undefined
    }
    if (!active) return undefined
    const isRetry = attempt !== retried.current
    retried.current = attempt
    if (!isRetry && costedKey.current === key) {
      // Back to the inputs the shown record was costed from: it is valid again, whatever happened to a newer try.
      setState({ status: 'ready', record: costedRecord.current })
      return undefined
    }
    let current = true
    setState((s) => ({ ...s, status: 'waiting' }))
    const timer = setTimeout(() => {
      costHouse(inputs.current).then(
        (record) => { if (current) { costedKey.current = key; costedRecord.current = record; setState({ status: 'ready', record }) } },
        (error) => {
          if (!current) return
          if (error instanceof CostSystemUnreachableError) setState((s) => ({ ...s, status: 'unavailable' }))
          else setCrash(() => { throw error })
        },
      )
    }, COSTING_PAUSE_MS)
    return () => { current = false; clearTimeout(timer) }
  }, [active, key, attempt])

  const retry = useCallback(() => setAttempt((a) => a + 1), [])
  return { status: state.status, record: state.record, stale: state.status === 'waiting' && state.record !== null, retry }
}
