// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import resolveHouses from './resolveHouses.js'

describe('resolveHouses', () => {
  it("an unpicked design takes the baseline's pick, marked pickFrom baseline", () => {
    const r = resolveHouses({ designPicks: { aboveGroundWalls: null }, baselineId: 'typicalTier2' }, builtIn)
    const basePick = builtIn.baselines.typicalTier2.aboveGroundWalls
    expect(r.design).toEqual({ pick: basePick, pickFrom: 'baseline' })
    expect(r.baseline).toEqual({ pick: basePick, pickFrom: 'baseline' })
  })

  it('a picked design keeps its own pick, marked pickFrom user', () => {
    const pick = { kind: 'rsiLevel', rsi: 3.96 }
    const r = resolveHouses({ designPicks: { aboveGroundWalls: pick }, baselineId: 'codeMinimum' }, builtIn)
    expect(r.design).toEqual({ pick, pickFrom: 'user' })
    expect(r.baseline).toEqual({ pick: builtIn.baselines.codeMinimum.aboveGroundWalls, pickFrom: 'baseline' })
  })
})
