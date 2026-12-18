// The What changed rows' words (final-review wave, item 8): the layer's name, and "<baseline> to <design>".
import { describe, it, expect, beforeAll } from 'vitest'
import { recordOf } from './costFixtures.js'

let rows
beforeAll(async () => { rows = (await recordOf('worked')).display.detail.aboveGroundWalls.madeOf.rows })

describe('what changed row words', () => {
  it('continuous insulation: its name, then "1 in to 2 in XPS"', () => {
    expect(rows[0]).toMatchObject({ slot: 'continuousInsulation', layerName: 'Continuous insulation', changeWords: '1 in to 2 in XPS' })
  })
  it('a layer only in the design: "none to ..."', () => {
    expect(rows[1]).toMatchObject({ slot: 'strapping', layerName: 'Strapping', changeWords: 'none to 1x3' })
  })
})
