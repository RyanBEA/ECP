// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from '../builtIn.js'
import pickToWall from './pickToWall.js'

describe('pickToWall', () => {
  it('rsi 3.96 returns the 3.96 assumed wall and says so', () => {
    const r = pickToWall({ kind: 'rsiLevel', rsi: 3.96 }, builtIn)
    expect(r.wall).toEqual(builtIn.assumedWalls.find((w) => w.rsiLevel === 3.96).wall)
    expect(r.assumedWall).toEqual({ rsiLevel: 3.96 })
  })

  it('a built pick is returned as given', () => {
    const wall = { wallType: 'wood', studSpacing: '16"' }
    expect(pickToWall({ kind: 'built', wall }, builtIn)).toEqual({ wall, assumedWall: false })
  })

  it('accepts only a number equal to a level: no rounding, no strings', () => {
    expect(pickToWall({ kind: 'rsiLevel', rsi: 3.96 }, builtIn).assumedWall).toEqual({ rsiLevel: 3.96 })
    for (const rsi of [3.964, 3.9600001, '3.96']) {
      expect(() => pickToWall({ kind: 'rsiLevel', rsi }, builtIn)).toThrow(/valid levels: 2\.97/)
    }
  })

  it('an unknown level throws, naming the valid levels', () => {
    expect(() => pickToWall({ kind: 'rsiLevel', rsi: 4 }, builtIn)).toThrow(
      /^No assumed wall for RSI 4; valid levels: 2\.97, 3\.08, 3\.69/,
    )
  })
})
