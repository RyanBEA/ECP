// @vitest-environment node
// A built wall the wall builder has not finished is unpicked: costed as the baseline's pick (ADR 0006), and the
// record's display says so in builder words.
import { describe, it, expect } from 'vitest'
import { costResolvedHouse } from './engine.js'

const resolved = {
  houseType: 'singleDetached',
  house: {
    id: 'worked', frontageFt: 33, depthFt: 30, storeyHeightFt: 9, rimJoistHeightFt: 1, basementWallHeightFt: 8,
    partyWalls: 0, exteriorDoors: 2, bedrooms: 3, tankSizeGal: 50, floorAreaSqFt: 1980,
  },
  windowsFraction: 0.17, foundation: 'basement', rimJoistCount: 2,
}
const run = (designPicks, baselineId = 'typicalTier2') => costResolvedHouse(resolved, { designPicks, baselineId })
const walls = (r) => r.display.categories.find((c) => c.id === 'aboveGroundWalls')

describe('a wall not finished on the Points tab', () => {
  it('is costed as the baseline wall: difference 0, pickFrom baseline', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'notFinished' } })
    expect(r.differences.aboveGroundWalls.exact.value).toBe(0)
    expect(r.houses.design.aboveGroundWalls.pickFrom).toBe('baseline')
    expect(r.houses.design.aboveGroundWalls.status).toBe('costed')
  })

  it('is marked not picked, with a note naming the baseline', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'notFinished' } })
    expect(walls(r).picked).toBe(false)
    expect(walls(r).note.value).toBe('Not finished on the Points tab, taken as the same as Typical Tier 2')
    expect((await run({ aboveGroundWalls: { kind: 'notFinished' } }, 'codeMinimum')).display.categories
      .find((c) => c.id === 'aboveGroundWalls').note.value).toMatch(/same as Code minimum$/)
  })

  it('is not counted among the things picked', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'notFinished' } })
    expect(r.display.pickedCount.value).toBe(0)
  })

  it('leaves other categories without a note', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'notFinished' }, windowsDoors: { u: 1.22 } })
    expect(r.display.categories.filter((c) => c.note !== undefined).map((c) => c.id)).toEqual(['aboveGroundWalls'])
    expect(r.display.categories.find((c) => c.id === 'windowsDoors').picked).toBe(true)
  })

  it('still costs a malformed built wall as not costed (the backstop)', async () => {
    const r = await run({ aboveGroundWalls: { kind: 'built', wall: {} } })
    expect(r.houses.design.aboveGroundWalls.status).toBe('notCosted')
  })
})
