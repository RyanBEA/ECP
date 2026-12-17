import { describe, it, expect } from 'vitest'
import { answer, unanswered, houseDetailsOf, partialHouseOf, isFixed } from './houseAnswers'

const full = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no', baselineId: 'typicalTier2' }

describe('house answers', () => {
  it('starts with everything unanswered, in question order', () => {
    expect(unanswered({})).toEqual(['houseType', 'storeys', 'sizeBand', 'windowsBand', 'foundation', 'heatPump', 'baselineId'])
  })

  it('takes answers in any order', () => {
    let a = {}
    a = answer(a, 'baselineId', 'codeMinimum')
    a = answer(a, 'foundation', 'slab')
    expect(unanswered(a)).toEqual(['houseType', 'storeys', 'sizeBand', 'windowsBand', 'heatPump'])
  })

  it('a mini-home fixes storeys, size and foundation, and they cannot be changed', () => {
    const a = answer({}, 'houseType', 'miniHome')
    expect(a).toMatchObject({ storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace' })
    expect(isFixed(a, 'storeys')).toBe(true)
    expect(answer(a, 'foundation', 'slab')).toBe(a)
  })

  it('another type after a mini-home clears the three; other answers stay', () => {
    const mini = answer(answer({}, 'windowsBand', 'more'), 'houseType', 'miniHome')
    const back = answer(mini, 'houseType', 'singleDetached')
    expect(back).toEqual({ houseType: 'singleDetached', windowsBand: 'more', storeys: undefined, sizeBand: undefined, foundation: undefined })
    expect(houseDetailsOf({ ...back, heatPump: 'no', baselineId: 'codeMinimum' })).toBeNull()
  })

  it('gives costing the five house answers and never the heat pump', () => {
    expect(houseDetailsOf(full)).toEqual({ houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' })
    expect(houseDetailsOf({ ...full, heatPump: undefined, baselineId: undefined })).not.toBeNull()
  })

  it('gives the words functions only what is answered', () => {
    expect(partialHouseOf({ houseType: 'rowEnd', heatPump: 'yes' })).toEqual({ houseType: 'rowEnd' })
  })
})
