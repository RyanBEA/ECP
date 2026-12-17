// Both baselines name a pick for every card, and the points they earn on main's tables bound what
// they stand for: Typical Tier 2 reaches Tier 2 (10 points) on every stored house and foundation,
// Code minimum earns at most 1 point from its cards (heated volume left out).
import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync, copyFileSync, readdirSync, rmSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import builtIn from './builtIn.js'
import baselineVentilationSre from './baselineVentilation.js'
import { houseQuantities } from './steps/quantities.js'
import { categories, calculateWallRsi, getWallPoints } from '../data/ecpData.js'
import { loadCost } from '../../scripts/loadCost.js'

const CARDS = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']
const FOUNDATIONS = ['basement', 'crawlSpace', 'slab']

// Points of one option on the Points tab's own table: the best option the value satisfies.
function tablePoints(categoryId, value) {
  const c = categories.find((x) => x.id === categoryId)
  const met = c.options.filter((o) => (c.direction === 'higher' ? value >= o.value : value <= o.value))
  return Math.max(0, ...met.map((o) => o.points))
}

function wallPoints(pick) {
  if (pick.kind === 'built') return getWallPoints(calculateWallRsi(pick.wall))
  return getWallPoints(pick.rsi)
}

function cardPoints(picks, houseType, foundation) {
  return {
    aboveGroundWalls: wallPoints(picks.aboveGroundWalls),
    // there is no below-grade wall on a slab or a crawl space
    belowGradeWalls: foundation === 'basement' ? tablePoints('belowGradeWalls', picks.belowGradeWalls.rsi) : 0,
    windowsDoors: tablePoints('windowsDoors', picks.windowsDoors.u),
    airtightness: picks.airtightness.ach === null ? 0 : tablePoints('airTightness', picks.airtightness.ach),
    ventilation: tablePoints('hrv', baselineVentilationSre(picks.ventilation, houseType, foundation)),
    waterHeating: picks.waterHeating.type === 'electricTank' ? 0
      : tablePoints(picks.waterHeating.type.startsWith('dhwGas') ? 'dhwGas' : 'dhwElectric', Number(picks.waterHeating.type.split('|')[1])),
  }
}

function rows(baselineId) {
  const out = []
  for (const [id, house] of Object.entries(builtIn.houseDefaults.houses)) {
    for (const foundation of id === 'miniHome' ? ['crawlSpace'] : FOUNDATIONS) {
      const stored = { house, windowsFraction: 0.195, foundation, rimJoistCount: 1 }
      const cards = cardPoints(builtIn.baselines[baselineId], id === 'miniHome' ? 'miniHome' : id.split('.')[0], foundation)
      const volume = tablePoints('volume', houseQuantities(stored, builtIn).heatedVolumeM3)
      const cardTotal = Object.values(cards).reduce((a, b) => a + b, 0)
      out.push({ id, foundation, cards, volume, cardTotal, total: cardTotal + volume })
    }
  }
  return out
}

describe('baselines', () => {
  it.each(['codeMinimum', 'typicalTier2'])('%s names a pick for all six cards', (name) => {
    expect(Object.keys(builtIn.baselines[name]).sort()).toEqual([...CARDS].sort())
  })

  it('has the values of the design table', () => {
    const b = builtIn.baselines
    expect(b.codeMinimum).toMatchObject({
      aboveGroundWalls: { kind: 'rsiLevel', rsi: 2.97 }, belowGradeWalls: { rsi: 2.98 }, windowsDoors: { u: 1.61 },
      airtightness: { ach: null }, ventilation: { sre: 60 }, waterHeating: { type: 'electricTank' },
    })
    expect(b.typicalTier2).toMatchObject({
      belowGradeWalls: { rsi: 3.46 }, windowsDoors: { u: 1.61 }, airtightness: { ach: null },
      ventilation: { sre: 65, onSlab: 75, onCrawlSpace: 75, miniHome: 65 }, waterHeating: { type: 'electricTank' },
    })
  })

  it('every pick is one the items can be found for', () => {
    const items = builtIn.taxonomyLookup
    for (const name of ['codeMinimum', 'typicalTier2']) {
      const p = builtIn.baselines[name]
      expect(builtIn.assumedFoundations.map((w) => w.rsiLevel)).toContain(p.belowGradeWalls.rsi)
      expect(items.windowsDoors).toHaveProperty(String(p.windowsDoors.u))
      expect(items.airtightness).toHaveProperty('untested')
      expect(items.ventilation).toHaveProperty(String(p.ventilation.sre))
      for (const k of ['onSlab', 'onCrawlSpace', 'miniHome']) if (p.ventilation[k] !== undefined) expect(items.ventilation).toHaveProperty(String(p.ventilation[k]))
      expect(items.waterHeating).toHaveProperty(p.waterHeating.type)
    }
  })

  it('Typical Tier 2 reaches 10 points on every stored house and foundation', () => {
    for (const r of rows('typicalTier2')) expect(r.total, `${r.id} on ${r.foundation}`).toBeGreaterThanOrEqual(10)
  })

  it('Code minimum earns at most 1 point from its cards, heated volume left out', () => {
    for (const r of rows('codeMinimum')) expect(r.cardTotal, `${r.id} on ${r.foundation}`).toBeLessThanOrEqual(1)
  })

  it('covers 12 houses on three foundations and the mini-home on a crawl space', () => {
    expect(rows('typicalTier2')).toHaveLength(12 * 3 + 1)
  })
})

describe('loadCost baselines for every card', () => {
  function withBaselines(text, fn) {
    const dir = mkdtempSync(join(tmpdir(), 'ecp-baselines6-'))
    try {
      for (const f of readdirSync('data/cost').filter((n) => n.endsWith('.yaml'))) copyFileSync(join('data/cost', f), join(dir, f))
      cpSync('data/cost/reference', join(dir, 'reference'), { recursive: true })
      writeFileSync(join(dir, 'baselines.yaml'), text)
      fn(dir)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }
  it('rejects a card the loader does not know', () => {
    withBaselines('codeMinimum:\n  heating: { x: 1 }\n', (dir) => {
      expect(() => loadCost(dir)).toThrow(/unknown key "codeMinimum.heating"/)
    })
  })
  it('rejects a below-grade pick with no assumed wall', () => {
    withBaselines('codeMinimum:\n  belowGradeWalls: { rsi: 9.9 }\n', (dir) => {
      expect(() => loadCost(dir)).toThrow(/belowGradeWalls.*9.9/)
    })
  })
  it('rejects an untested airtightness written as a number that has no row', () => {
    withBaselines('codeMinimum:\n  airtightness: { ach: 7 }\n', (dir) => {
      expect(() => loadCost(dir)).toThrow(/airtightness/)
    })
  })
})
