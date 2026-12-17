// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { answer } from './index.js'
import table from './table.json'
import { runContractSuite, assertNoQuantity, assertCostedEntryShape } from './contractSuite.js'
import lookup from '../data/generated/cost/taxonomy-lookup.json'
import continuousIns from '../data/generated/continuous-ins.json'

const here = dirname(fileURLToPath(import.meta.url))
const examplesDir = join(here, '../../docs/cost-system-contract')
const exampleFiles = readdirSync(examplesDir).filter((f) => f.endsWith('.json')).sort()

const baseRequest = (targets) => ({
  region: 'CA-NS',
  year: 2026,
  construction_context: 'new_construction',
  targets: targets.map((t) => ({ takeoff_unit: 'per_sqft_wall', ...t })),
})

async function amountFor(targetId) {
  const { estimates } = await answer(baseRequest([{ target_id: targetId }]))
  return estimates[0].amount_overall
}

runContractSuite(answer, {
  knownTargetId: 'wall.framing.stud_2x6_16oc',
  unknownTargetId: 'wall.cladding.not_in_the_table',
})

describe('stand-in examples', () => {
  it('there are four example files', () => {
    expect(exampleFiles).toEqual([
      'drawn-from-band.json',
      'no-estimate.json',
      'worked-example-baseline.json',
      'worked-example-design.json',
    ])
  })

  it.each(exampleFiles)('example file %s: its response equals answer(its request)', async (file) => {
    const { request, response } = JSON.parse(readFileSync(join(examplesDir, file), 'utf8'))
    assertNoQuantity(request)
    expect(await answer(request)).toEqual(response)
    response.estimates.filter((e) => !e.no_estimate).forEach(assertCostedEntryShape)
  })
})

describe('stand-in table', () => {
  const lookupRows = [
    ...Object.values(lookup.aboveGroundWalls).flatMap((section) => Object.values(section)),
    ...Object.values(lookup.belowGradeWalls),
    ...['windowsDoors', 'airtightness', 'ventilation', 'waterHeating'].flatMap((c) => Object.values(lookup[c]).flat()),
  ]

  it('every target_id in the taxonomy lookup has a table row', () => {
    const missing = [...new Set(lookupRows.map((r) => r.target_id))].filter((id) => !table[id])
    expect(missing).toEqual([])
  })

  it('a row is per_inch exactly where the lookup says per_inch', () => {
    for (const row of lookupRows) {
      expect(Boolean(table[row.target_id].per_inch), row.target_id).toBe(Boolean(row.per_inch))
    }
  })

  it('every row has placeholder: true and a derivation beginning "Placeholder"', () => {
    for (const [id, row] of Object.entries(table)) {
      expect(row.placeholder, id).toBe(true)
      expect(row.derivation.startsWith('Placeholder'), id).toBe(true)
    }
  })

  it('the nine fixed rows have the spec amounts', () => {
    const fixed = {
      'wall.framing.stud_2x6_16oc': 3.5,
      'wall.cavity_insulation.r24_batt_2x6': 1.6,
      'wall.continuous_insulation.xps_iv_1in': 1.6,
      'wall.continuous_insulation.xps_iv_2in': 2.9,
      'wall.sheathing.waferboard_osb_7_16in': 0.85,
      'wall.control_layer.poly_vapour_6mil': 0.23,
      'wall.strapping.1x3_16oc': 0.95,
      'wall.cladding.vinyl_siding': 4.05,
      'wall.interior_finish.gypsum_1_2in': 1.65,
    }
    for (const [id, amount] of Object.entries(fixed)) expect(table[id].amount_overall, id).toBe(amount)
    expect(table['wall.continuous_insulation.xps_iv_2in'].amount_material).toBe(2.4)
    expect(table['wall.continuous_insulation.xps_iv_2in'].amount_labour).toBe(0.5)
  })

  it('xps_iv_1_5in is answered from band under_2in and xps_iv_2_5in from band 2in_plus; xps 1, 2, 3 in are exact', async () => {
    const ids = [1, '1_5', 2, '2_5', 3].map((t) => `wall.continuous_insulation.xps_iv_${t}in`)
    const { estimates } = await answer(baseRequest(ids.map((target_id) => ({ target_id }))))
    const byId = Object.fromEntries(estimates.map((e) => [e.target_id, e]))
    expect(byId[ids[1]].amount_overall).toBe(1.6)
    expect(byId[ids[1]].resolution_applied).toEqual({
      target_match: 'context_band',
      band: 'under_2in',
      drawn_from: ['wall.continuous_insulation.xps_iv_1in'],
    })
    expect(byId[ids[3]].amount_overall).toBe(3.3)
    expect(byId[ids[3]].resolution_applied).toEqual({
      target_match: 'context_band',
      band: '2in_plus',
      drawn_from: ['wall.continuous_insulation.xps_iv_2in', 'wall.continuous_insulation.xps_iv_3in'],
    })
    expect(byId[ids[4]].amount_overall).toBe(3.7)
    for (const i of [0, 2, 4]) expect(byId[ids[i]].resolution_applied).toEqual({ target_match: 'exact' })
  })

  it('exactly one row is a backstop, and every row not otherwise described is exact', () => {
    const matches = Object.entries(table).map(([id, r]) => [id, r.resolution_applied.target_match])
    expect(matches.filter(([, m]) => m === 'backstop')).toHaveLength(1)
    const notExact = matches.filter(([, m]) => m !== 'exact').map(([id]) => id).sort()
    expect(notExact).toEqual([
      'wall.cladding.stucco',
      'wall.continuous_insulation.xps_iv_1_5in',
      'wall.continuous_insulation.xps_iv_2_5in',
    ])
  })

  it('a per_inch target at depth 3.5 costs 3.5 x its row amount', async () => {
    const perInch = Object.entries(table).filter(([, r]) => r.per_inch)
    expect(perInch.length).toBeGreaterThan(0)
    const { estimates } = await answer(
      baseRequest(perInch.map(([target_id]) => ({ target_id, context: { installed_depth_in: 3.5 } }))),
    )
    estimates.forEach((e, i) => expect(e.amount_overall).toBe(3.5 * perInch[i][1].amount_overall))
  })

  it('a per_inch target with no depth is answered no_estimate and says the depth is missing', async () => {
    const id = Object.keys(table).find((k) => table[k].per_inch)
    const { estimates } = await answer(baseRequest([{ target_id: id }]))
    expect(estimates[0].no_estimate).toBe(true)
    expect(estimates[0].derivation).toMatch(/depth/i)
  })
})

describe('stand-in monotonic costs', () => {
  const fractionToNumber = (s) =>
    s
      .replace('"', '')
      .split('-')
      .map((part) => (part.includes('/') ? Number(part.split('/')[0]) / Number(part.split('/')[1]) : Number(part)))
      .reduce((a, b) => a + b, 0)

  it('within each continuous-insulation type, cost never decreases with thickness', async () => {
    for (const [type, data] of Object.entries(continuousIns)) {
      const thicknesses = Object.keys(data.thicknesses).sort((a, b) => fractionToNumber(a) - fractionToNumber(b))
      const amounts = []
      for (const t of thicknesses) {
        const row = lookup.aboveGroundWalls.continuous_insulation[`${type}|${t}`]
        expect(row, `${type}|${t}`).toBeDefined()
        amounts.push(await amountFor(row.target_id))
      }
      for (let i = 1; i < amounts.length; i++) {
        expect(amounts[i], `${type} ${thicknesses[i]}`).toBeGreaterThanOrEqual(amounts[i - 1])
      }
    }
  })

  it('within fibreglass and mineral-wool batts of one stud size, cost never decreases with R', async () => {
    const groups = {}
    for (const [key, row] of Object.entries(lookup.aboveGroundWalls.cavity_insulation)) {
      const m = key.match(/^(\w+)\|(Fiberglass Batt|Mineral Wool Batt)\|(\S+) R(\d+)$/)
      if (!m) continue
      const [, framing, batt, size, r] = m
      ;(groups[`${framing}|${batt}|${size}`] ??= []).push({ r: Number(r), id: row.target_id })
    }
    expect(Object.keys(groups).length).toBeGreaterThan(0)
    for (const [group, items] of Object.entries(groups)) {
      items.sort((a, b) => a.r - b.r)
      let previous = -Infinity
      for (const item of items) {
        const amount = await amountFor(item.id)
        expect(amount, `${group} R${item.r}`).toBeGreaterThanOrEqual(previous)
        previous = amount
      }
    }
  })
})
