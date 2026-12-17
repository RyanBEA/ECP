// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import builtIn from './builtIn.js'
import { loadCost } from '../../scripts/loadCost.js'
import { calculateWallRsi, wallPointsThresholds, MIN_WALL_RSI } from '../data/ecpData.js'

const levels = [MIN_WALL_RSI, ...wallPointsThresholds.map((t) => t.minRsi)]
const walls = builtIn.assumedWalls
const lookup = builtIn.taxonomyLookup.aboveGroundWalls

describe('assumed walls', () => {
  it('there are 12 assumed walls, one per level: 2.97 and each minRsi in thresholds.json', () => {
    expect(walls).toHaveLength(12)
    expect(walls.map((w) => w.rsiLevel)).toEqual(levels)
    expect(levels[0]).toBe(2.97)
  })

  it("each assumed wall's calculateWallRsi (rounded to 2 decimals) is >= its level and < the next level", () => {
    walls.forEach((w, i) => {
      const rsi = Math.round(calculateWallRsi(w.wall) * 100) / 100
      expect(rsi, `level ${w.rsiLevel} computed ${rsi}`).toBeGreaterThanOrEqual(w.rsiLevel)
      if (i + 1 < walls.length) {
        expect(rsi, `level ${w.rsiLevel} computed ${rsi}`).toBeLessThan(walls[i + 1].rsiLevel)
      }
    })
  })

  it("each assumed wall's every layer has a lookup row", () => {
    for (const { rsiLevel, wall } of walls) {
      const stud = wall.cavityType.split(' ')[0]
      const spacing = wall.studSpacing.replace('"', '')
      const keys = [
        ['framing', `${wall.wallType}|${stud}|${spacing}`],
        ['cavity_insulation', `${wall.wallType}|${wall.cavityMaterial}|${wall.cavityType}`],
        ['sheathing', wall.sheathingId],
        ['cladding', wall.claddingId],
        ['interior_finish', 'drywall'],
      ]
      if (wall.contInsType) {
        keys.push(['continuous_insulation', `${wall.contInsType}|${wall.contInsThickness}`])
      }
      for (const [section, key] of keys) {
        expect(lookup[section]?.[key], `level ${rsiLevel}: ${section}["${key}"]`).toBeDefined()
      }
    }
  })
})

describe('baselines', () => {
  it('codeMinimum names a level that has an assumed wall', () => {
    const pick = builtIn.baselines.codeMinimum.aboveGroundWalls
    expect(pick.kind).toBe('rsiLevel')
    expect(walls.map((w) => w.rsiLevel)).toContain(pick.rsi)
  })

  it('typicalTier2 is the built 3.96 wall', () => {
    const pick = builtIn.baselines.typicalTier2.aboveGroundWalls
    expect(pick).toEqual({ kind: 'built', wall: walls.find((w) => w.rsiLevel === 3.96).wall })
  })
})

describe('loadCost baselines', () => {
  it('loadCost rejects a baseline naming rsi 3.00', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ecp-baselines-'))
    try {
      writeFileSync(join(dir, 'assumed-walls.yaml'), `- rsiLevel: 2.97
  wall:
    wallType: wood
    assemblyType: single
    studSpacing: '16"'
    cavityMaterial: Fiberglass Batt
    cavityType: 2x6 R22
    sheathingId: osb_11
    claddingId: vinyl_siding
`)
      writeFileSync(join(dir, 'baselines.yaml'), `codeMinimum:
  aboveGroundWalls: { kind: rsiLevel, rsi: 3.00 }
`)
      expect(() => loadCost(dir)).toThrow(/baselines\.yaml.*3(\.00?)?.*no assumed wall/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
