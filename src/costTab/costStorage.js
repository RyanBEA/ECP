// What the Cost tab keeps in the browser between visits: the house answers, the heat pump and baseline answers, and the
// builder's own prices, under one versioned key. Not kept: the Points picks and which category is open.
// Storage can be blocked (private mode), full, hold text that is not JSON, or hold another version's shape: every
// one of those reads as a first visit, never throws, and writes nothing that would break the next visit.
import { QUESTION_FIELDS, ANSWER_VALUES, MINI_HOME_FIXED, answer } from './houseAnswers'

export const COST_STORAGE_KEY = 'ecp.cost'
export const COST_STORAGE_VERSION = 1

const FIRST_VISIT = () => ({ answers: {}, ownPrices: [] })
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x)
const store = () => { try { return window.localStorage } catch { return null } }

// The answers that are still answers: a known question holding one of its buttons' values, and a mini-home's fixed
// three as they must be. Applied through answer() so the rules between answers hold as they do on screen.
function usableAnswers(raw) {
  if (!isObject(raw)) return {}
  let answers = {}
  const fields = ['houseType', ...QUESTION_FIELDS.filter((f) => f !== 'houseType')]
  for (const field of fields) {
    if (raw[field] !== undefined && ANSWER_VALUES[field].includes(raw[field])) answers = answer(answers, field, raw[field])
  }
  // A size of "mini-home" belongs to a mini-home only; a mini-home keeps its fixed three whatever was stored.
  if (answers.houseType !== 'miniHome' && answers.sizeBand === 'miniHome') delete answers.sizeBand
  if (answers.houseType === 'miniHome') Object.assign(answers, MINI_HOME_FIXED)
  return answers
}

const PRICE_FIELDS = ['material', 'labour', 'total']
const usablePrice = (e) => isObject(e) && typeof e.option === 'string' && e.option !== '' && typeof e.unit === 'string'
  && PRICE_FIELDS.some((f) => e[f] !== undefined)
  && PRICE_FIELDS.every((f) => e[f] === undefined || (typeof e[f] === 'number' && Number.isFinite(e[f]) && e[f] >= 0))
const cleanPrice = (e) => ({
  option: e.option,
  ...(isObject(e.context) && { context: e.context }),
  ...Object.fromEntries(PRICE_FIELDS.filter((f) => e[f] !== undefined).map((f) => [f, e[f]])),
  unit: e.unit,
  ...(typeof e.typedOn === 'string' && { typedOn: e.typedOn }),
})
const usablePrices = (raw) => (Array.isArray(raw) ? raw.filter(usablePrice).map(cleanPrice) : [])

// -> { answers, ownPrices }: what was kept, or a first visit's nothing.
export function loadCost() {
  try {
    const text = store()?.getItem(COST_STORAGE_KEY)
    if (text === null || text === undefined) return FIRST_VISIT()
    const data = JSON.parse(text)
    if (!isObject(data) || data.version !== COST_STORAGE_VERSION) return FIRST_VISIT()
    return { answers: usableAnswers(data.answers), ownPrices: usablePrices(data.ownPrices) }
  } catch {
    return FIRST_VISIT()
  }
}

// Keeps { answers, ownPrices }; with nothing to keep, clears the key. Silent when storage will not take it.
export function saveCost({ answers = {}, ownPrices = [] }) {
  try {
    const kept = usableAnswers(answers)
    const prices = usablePrices(ownPrices)
    const storage = store()
    if (!storage) return
    if (Object.keys(kept).length === 0 && prices.length === 0) storage.removeItem(COST_STORAGE_KEY)
    else storage.setItem(COST_STORAGE_KEY, JSON.stringify({ version: COST_STORAGE_VERSION, answers: kept, ownPrices: prices }))
  } catch {
    // blocked or full: the builder carries on, the answers just are not kept
  }
}
