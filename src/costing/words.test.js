// @vitest-environment node
// The words the Cost tab shows before and beside a costing: what a baseline contains, the house in words,
// and the record's display names (the baseline, each house's pick in a category).
import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync, copyFileSync, readdirSync, readFileSync, rmSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { baselineContents, houseSummary, costHouse } from './index.js'
import { loadCost } from '../../scripts/loadCost.js'

const full = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const line = (lines, category) => lines.find((l) => l.category === category)

describe('baselineContents', () => {
  it('names a line for every costed category, in card order', () => {
    expect(baselineContents('typicalTier2', {}).map((l) => l.category))
      .toEqual(['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating'])
  })

  it('with the foundation unanswered, the HRV and the below-grade wall say they depend on it', () => {
    const lines = baselineContents('typicalTier2', {})
    expect(line(lines, 'ventilation')).toEqual({ category: 'ventilation', description: 'HRV 65% SRE (75% on a slab or crawl space)', dependsOn: 'foundation' })
    expect(line(lines, 'belowGradeWalls')).toMatchObject({ dependsOn: 'foundation' })
    expect(line(lines, 'belowGradeWalls').description).toMatch(/RSI 3\.46/)
    expect(line(lines, 'belowGradeWalls').description).toMatch(/basement/)
  })

  it('a mini-home answered: HRV 65% SRE, nothing depends on the foundation', () => {
    const lines = baselineContents('typicalTier2', { houseType: 'miniHome' })
    expect(line(lines, 'ventilation')).toEqual({ category: 'ventilation', description: 'HRV 65% SRE' })
    expect(line(lines, 'belowGradeWalls').dependsOn).toBeUndefined()
    expect(line(lines, 'belowGradeWalls').description).toMatch(/no below-grade wall/i)
  })

  it.each([
    ['basement', 'HRV 65% SRE', 'RSI 3.46 below-grade wall'],
    ['slab', 'HRV 75% SRE', 'No below-grade wall on a slab'],
    ['crawlSpace', 'HRV 75% SRE', 'No below-grade wall on a vented crawl space'],
  ])('foundation %s answered', (foundation, hrv, below) => {
    const lines = baselineContents('typicalTier2', { houseType: 'singleDetached', foundation })
    expect(line(lines, 'ventilation')).toEqual({ category: 'ventilation', description: hrv })
    expect(line(lines, 'belowGradeWalls')).toEqual({ category: 'belowGradeWalls', description: below })
  })

  it('Code minimum: one HRV whatever the foundation, its walls by RSI', () => {
    const lines = baselineContents('codeMinimum', {})
    expect(line(lines, 'ventilation')).toEqual({ category: 'ventilation', description: 'HRV 60% SRE' })
    expect(line(lines, 'aboveGroundWalls').description).toBe('RSI 2.97 wall')
    expect(line(lines, 'windowsDoors').description).toBe('U 1.61 windows and doors')
    expect(line(lines, 'airtightness').description).toBe('Not tested')
    expect(line(lines, 'waterHeating').description).toBe('Electric storage tank')
  })

  it('Typical Tier 2 describes its built wall in parts', () => {
    expect(line(baselineContents('typicalTier2', {}), 'aboveGroundWalls').description)
      .toBe('Single-stud wood wall, 2x6 R24 Fiberglass Batt, 1" XPS outside')
  })

  it('rejects an unknown baseline', () => {
    expect(() => baselineContents('nope', {})).toThrow(/Unknown baselineId/)
  })
})

describe('houseSummary', () => {
  it('writes the answers in words', () => {
    expect(houseSummary(full)).toBe('Single detached · 2 storeys · under 2,000 sq ft · typical windows · basement')
  })
  it('one storey, a larger house, fewer windows, a slab', () => {
    expect(houseSummary({ houseType: 'rowEnd', storeys: 1, sizeBand: 'atLeast2000', windowsBand: 'fewer', foundation: 'slab' }))
      .toBe('Row end · 1 storey · 2,000 sq ft or more · fewer windows · slab')
  })
  it('a mini-home leaves out its fixed size', () => {
    expect(houseSummary({ houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', windowsBand: 'more', foundation: 'crawlSpace' }))
      .toBe('Mini-home · 1 storey · more windows · crawl space')
  })
})

describe('the record names the baseline and each house\'s pick', () => {
  it('the baseline by name', async () => {
    const t = await costHouse({ houseDetails: full, designPicks: {}, baselineId: 'typicalTier2' })
    const c = await costHouse({ houseDetails: full, designPicks: {}, baselineId: 'codeMinimum' })
    expect(t.display.baselineName).toMatchObject({ value: 'Typical Tier 2', kind: 'builtIn', from: 'data/cost/display-words.yaml#baseline_names.typicalTier2' })
    expect(c.display.baselineName.value).toBe('Code minimum')
  })

  it('each costed category gives both houses\' picks in builder words', async () => {
    const r = await costHouse({
      houseDetails: full, baselineId: 'typicalTier2',
      designPicks: { belowGradeWalls: { rsi: 3.9 }, ventilation: { sre: 75 }, windowsDoors: { u: 1.22 }, airtightness: { ach: 1.5 } },
    })
    const p = (c) => r.display.detail[c].pickDescriptions
    expect(p('belowGradeWalls')).toEqual({ design: 'RSI 3.90 below-grade wall', baseline: 'RSI 3.46 below-grade wall' })
    expect(p('ventilation')).toEqual({ design: 'HRV 75% SRE', baseline: 'HRV 65% SRE' })
    expect(p('windowsDoors')).toEqual({ design: 'U 1.22 windows and doors', baseline: 'U 1.61 windows and doors' })
    expect(p('airtightness')).toEqual({ design: '1.5 ACH at 50 Pa', baseline: 'Not tested' })
    expect(p('waterHeating')).toEqual({ design: 'Electric storage tank', baseline: 'Electric storage tank' })
  })

  it('an unpicked card reads as the baseline\'s own pick; the baseline HRV follows the foundation', async () => {
    const r = await costHouse({ houseDetails: { ...full, foundation: 'slab' }, baselineId: 'typicalTier2', designPicks: {} })
    expect(r.display.detail.ventilation.pickDescriptions).toEqual({ design: 'HRV 75% SRE', baseline: 'HRV 75% SRE' })
  })

  it('a heat pump water heater and a built wall', async () => {
    const r = await costHouse({
      houseDetails: full, baselineId: 'codeMinimum',
      designPicks: { waterHeating: { type: 'dhwElectric|2.35' }, aboveGroundWalls: { kind: 'rsiLevel', rsi: 3.96 } },
    })
    expect(r.display.detail.waterHeating.pickDescriptions.design).toBe('Heat pump water heater, EF 2.35')
    expect(r.display.detail.aboveGroundWalls.pickDescriptions).toEqual({ design: 'RSI 3.96 wall', baseline: 'RSI 2.97 wall' })
  })
})

describe('words fail loudly', () => {
  it.each([
    ['houseType', { houseType: 'castle' }],
    ['sizeBand', { sizeBand: 'huge' }],
    ['windowsBand', { windowsBand: undefined }],
    ['foundation', { foundation: 'stilts' }],
  ])('houseSummary throws on an unknown %s', (field, bad) => {
    expect(() => houseSummary({ ...full, ...bad })).toThrow(new RegExp(`houseSummary: no words for ${field}`))
  })

  it('houseSummary still omits a mini-home\'s size band', () => {
    expect(houseSummary({ houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', windowsBand: 'typical', foundation: 'crawlSpace' }))
      .toBe('Mini-home · 1 storey · typical windows · crawl space')
  })

  const withWords = (edit, fn) => {
    const dir = mkdtempSync(join(tmpdir(), 'ecp-words-'))
    try {
      for (const f of readdirSync('data/cost').filter((n) => n.endsWith('.yaml'))) copyFileSync(join('data/cost', f), join(dir, f))
      cpSync('data/cost/reference', join(dir, 'reference'), { recursive: true })
      writeFileSync(join(dir, 'display-words.yaml'), edit(readFileSync('data/cost/display-words.yaml', 'utf8')))
      fn(dir)
    } finally { rmSync(dir, { recursive: true, force: true }) }
  }

  it('the shipped words load', () => {
    withWords((t) => t, (dir) => expect(() => loadCost(dir)).not.toThrow())
  })
  it.each([
    ['a misspelt placeholder', 'HRV {sre}% SRE\n', 'HRV {sra}% SRE\n', /pick_words\.ventilation.*\{sre\}.*\{sra\}/],
    ['a missing placeholder', 'RSI {rsi} below-grade wall', 'RSI below-grade wall', /pick_words\.belowGradeWalls/],
    ['a placeholder where the code fills none', 'Electric storage tank', 'Electric {tank} storage tank', /pick_words\.waterHeating\.electricTank/],
  ])('rejects %s', (_, from, to, message) => {
    withWords((t) => { expect(t).toContain(from); return t.replace(from, to) }, (dir) => expect(() => loadCost(dir)).toThrow(message))
  })
})
