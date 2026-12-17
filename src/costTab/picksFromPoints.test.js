import { describe, it, expect } from 'vitest'
import { categories } from '../data/ecpData'
import { picksFromPoints } from './picksFromPoints'

const index = (id, value) => categories.find((c) => c.id === id).options.findIndex((o) => o.value === value)
const wood = {
  wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
  cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
}
const none = { aboveGroundWalls: null, belowGradeWalls: null, windowsDoors: null, airtightness: null, ventilation: null, waterHeating: null }

describe('picksFromPoints', () => {
  it('gives every category unpicked when nothing is picked', () => {
    expect(picksFromPoints({ selections: {}, wallSelection: {} })).toEqual(none)
  })

  it('turns each card option into the value it stands for', () => {
    const selections = {
      belowGradeWalls: index('belowGradeWalls', 3.9),
      windowsDoors: index('windowsDoors', 1.22),
      airTightness: index('airTightness', 1.5),
      hrv: index('hrv', 65),
    }
    expect(picksFromPoints({ selections, wallSelection: {} })).toEqual({
      ...none,
      belowGradeWalls: { rsi: 3.9 }, windowsDoors: { u: 1.22 }, airtightness: { ach: 1.5 }, ventilation: { sre: 65 },
    })
  })

  it('treats the 2.5 air tightness option as a pick, not as untested', () => {
    const r = picksFromPoints({ selections: { airTightness: index('airTightness', 2.5) }, wallSelection: {} })
    expect(r.airtightness).toEqual({ ach: 2.5 })
  })

  it('folds the exclusive water heating group into one pick', () => {
    const electric = picksFromPoints({ selections: { dhwElectric: 0 }, wallSelection: {} })
    expect(electric.waterHeating).toEqual({ type: 'dhwElectric|2.35' })
    const gas = picksFromPoints({ selections: { dhwGas: index('dhwGas', 0.92) }, wallSelection: {} })
    expect(gas.waterHeating).toEqual({ type: 'dhwGas|0.92' })
  })

  it('takes a wall picked as an RSI level in the simple mode', () => {
    const wallCategory = categories.find((c) => c.id === 'aboveGroundWalls')
    const i = wallCategory.options.findIndex((o) => o.value === 4.4)
    expect(picksFromPoints({ selections: {}, wallSelection: { simpleIndex: i } }).aboveGroundWalls)
      .toEqual({ kind: 'rsiLevel', rsi: 4.4 })
  })

  it('takes a finished built wall as built', () => {
    expect(picksFromPoints({ selections: {}, wallSelection: wood }).aboveGroundWalls).toEqual({ kind: 'built', wall: wood })
  })

  it('marks an unfinished built wall as not finished', () => {
    expect(picksFromPoints({ selections: {}, wallSelection: { wallType: 'wood', assemblyType: 'single' } }).aboveGroundWalls)
      .toEqual({ kind: 'notFinished' })
  })

  it('leaves the wall unpicked when the builder has not been started', () => {
    expect(picksFromPoints({ selections: {}, wallSelection: { simpleIndex: null } }).aboveGroundWalls).toBeNull()
  })
})
