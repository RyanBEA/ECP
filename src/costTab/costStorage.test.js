import { describe, it, expect, afterEach, vi } from 'vitest'
import { loadCost, saveCost, COST_STORAGE_KEY } from './costStorage'

const ANSWERS = { houseType: 'rowEnd', storeys: 2, sizeBand: 'atLeast2000', windowsBand: 'more', foundation: 'basement', heatPump: 'yes', baselineId: 'codeMinimum' }
const OWN = [{ option: 'opt-a', unit: '$/sqft', total: 4, typedOn: '2026-12-18' }, { option: 'opt-b', context: { a: 1 }, unit: '$/sqft/in', material: 0.2, labour: 0.1, typedOn: '2026-12-18' }]
const FIRST = { answers: {}, ownPrices: [] }

afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

describe('costStorage', () => {
  it('a first visit finds nothing and writes nothing', () => {
    expect(loadCost()).toEqual(FIRST)
    expect(localStorage.length).toBe(0)
  })

  it('keeps the house answers, heat pump, baseline and own prices under one versioned key', () => {
    saveCost({ answers: ANSWERS, ownPrices: OWN })
    expect(localStorage.length).toBe(1)
    const raw = JSON.parse(localStorage.getItem(COST_STORAGE_KEY))
    expect(raw.version).toBe(2)
    expect(loadCost()).toEqual({ answers: ANSWERS, ownPrices: OWN })
  })

  it('keeps nothing else: not the Points picks, not an opened category', () => {
    saveCost({ answers: { ...ANSWERS, selections: { a: 1 }, openCategory: 'x' }, ownPrices: [], picks: {} })
    const raw = JSON.parse(localStorage.getItem(COST_STORAGE_KEY))
    expect(Object.keys(raw).sort()).toEqual(['answers', 'ownPrices', 'version'])
    expect(Object.keys(raw.answers).sort()).toEqual(Object.keys(ANSWERS).sort())
  })

  it('a partly answered house is kept as it is', () => {
    saveCost({ answers: { houseType: 'singleDetached', windowsBand: 'fewer' }, ownPrices: [] })
    expect(loadCost().answers).toEqual({ houseType: 'singleDetached', windowsBand: 'fewer' })
  })

  it('a mini-home keeps its fixed answers', () => {
    saveCost({ answers: { houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace', windowsBand: 'typical' }, ownPrices: [] })
    expect(loadCost().answers).toMatchObject({ houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace' })
  })

  it('saving nothing clears the key', () => {
    saveCost({ answers: ANSWERS, ownPrices: OWN })
    saveCost({ answers: {}, ownPrices: [] })
    expect(localStorage.length).toBe(0)
  })
})

describe('storage holding something unusable behaves as a first visit', () => {
  const put = (value) => localStorage.setItem(COST_STORAGE_KEY, typeof value === 'string' ? value : JSON.stringify(value))

  it.each([
    ['an older version', { version: 0, answers: ANSWERS, ownPrices: OWN }],
    // Version 1 filed own prices by list position: its keys no longer name an item.
    ['version 1, own prices by list position', { version: 1, answers: ANSWERS, ownPrices: OWN }],
    ['a newer version', { version: 3, answers: ANSWERS, ownPrices: OWN }],
    ['no version', { answers: ANSWERS, ownPrices: OWN }],
    ['malformed JSON', '{"version":1,'],
    ['not JSON at all', 'hello'],
    ['null', 'null'],
    ['an array', '[1,2]'],
    ['a number', '7'],
  ])('%s', (_name, value) => {
    put(value)
    expect(loadCost()).toEqual(FIRST)
  })

  it('does not throw on, nor keep, values that are not answers', () => {
    put({ version: 2, answers: { houseType: 'castle', storeys: 9, windowsBand: 'typical', heatPump: {}, baselineId: 'codeMinimum' }, ownPrices: 'x' })
    expect(loadCost()).toEqual({ answers: { windowsBand: 'typical', baselineId: 'codeMinimum' }, ownPrices: [] })
  })

  it('drops own prices that are not usable and keeps the rest', () => {
    put({ version: 2, answers: {}, ownPrices: [{ option: 'ok', unit: '$/sqft', total: 3, typedOn: '2026-12-18' }, { option: 'bad', unit: '$/sqft', total: -1 }, { total: 2 }, 'x', null, { option: 'nan', unit: '$/sqft', total: 'a' }] })
    expect(loadCost().ownPrices).toEqual([{ option: 'ok', unit: '$/sqft', total: 3, typedOn: '2026-12-18' }])
  })

  it('a version change is overwritten by the next save, so the visit after it is normal', () => {
    put({ version: 0, answers: ANSWERS })
    expect(loadCost()).toEqual(FIRST)
    saveCost({ answers: { houseType: 'rowEnd' }, ownPrices: [] })
    expect(loadCost().answers).toEqual({ houseType: 'rowEnd' })
  })
})

describe('blocked storage (private mode)', () => {
  it('getItem throwing: a first visit, no throw', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    expect(loadCost()).toEqual(FIRST)
  })
  it('setItem throwing (quota or private mode): no throw', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    expect(() => saveCost({ answers: ANSWERS, ownPrices: OWN })).not.toThrow()
  })
  it('removeItem throwing: no throw', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    expect(() => saveCost({ answers: {}, ownPrices: [] })).not.toThrow()
  })
  it('window.localStorage itself throwing on access: no throw', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('denied', 'SecurityError') })
    expect(loadCost()).toEqual(FIRST)
    expect(() => saveCost({ answers: ANSWERS, ownPrices: OWN })).not.toThrow()
  })
})
