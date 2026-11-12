// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import builtIn from './builtIn.js'
import { defaultCostDir, readTaxonomySnapshot, SNAPSHOT_FILE } from '../../scripts/loadCost.js'
import wallData from '../data/generated/wall-data.json'
import continuousIns from '../data/generated/continuous-ins.json'
import boundaryOptions from '../data/generated/boundary-options.json'
import icfData from '../data/generated/icf-data.json'
import doubleStudData from '../data/generated/double-stud-data.json'

const SOURCE_CSV =
  '/srv/clients/BTZx/cost-DB-and-ECP/25_Working/D1_Final/appendices/taxonomy_options_catalog.csv'
const snapshotPath = join(defaultCostDir, SNAPSHOT_FILE)
const lookup = builtIn.taxonomyLookup

// Every option the wall builder offers, read from its own generated data, as lookup keys per section.
function wallBuilderKeys() {
  const framing = new Set()
  const cavity = new Set()
  for (const [wallType, data] of Object.entries(wallData)) {
    for (const stud of Object.keys(data.studs)) {
      for (const spacing of Object.keys(data.spacings)) framing.add(`${wallType}|${stud}|${spacing}`)
    }
    for (const spacing of Object.values(data.spacings)) {
      for (const [material, types] of Object.entries(spacing.materials)) {
        for (const type of Object.keys(types)) cavity.add(`${wallType}|${material}|${type}`)
      }
    }
  }
  const serviceFraming = new Set()
  for (const stud of Object.keys(wallData.wood.studs)) {
    for (const spacing of Object.keys(wallData.wood.spacings)) serviceFraming.add(`${stud}|${spacing}`)
  }
  const fill = new Set()
  for (const rows of Object.values(doubleStudData)) {
    for (const row of Object.values(rows)) fill.add(row.material)
  }
  const ciTypeThickness = []
  for (const [type, data] of Object.entries(continuousIns)) {
    for (const thickness of Object.keys(data.thicknesses)) ciTypeThickness.push(`${type}|${thickness}`)
  }
  const pic = Object.keys(continuousIns.Polyiso.thicknesses).map((th) => `PIC|${th}`)
  const sheathing = boundaryOptions.sheathing.options.map((o) => o.id)
  return {
    framing,
    service_framing: serviceFraming,
    cavity_insulation: cavity,
    fill,
    continuous_insulation: new Set([...ciTypeThickness, ...pic]),
    interior_layer: new Set([...sheathing, ...ciTypeThickness, ...pic]),
    sheathing: new Set(sheathing),
    cladding: new Set(boundaryOptions.cladding.options.map((o) => o.id)),
    icf_form: new Set(icfData.forms.map((f) => f.label)),
    // The wall builder's fixed interior drywall (boundary-options.json "drywall"), not a choice.
    interior_finish: new Set(['drywall'].filter((k) => k in boundaryOptions)),
    rule_layers: new Set(Object.values(builtIn.layerRules).map((rule) => rule.adds)),
  }
}

function allRows() {
  const rows = []
  for (const [section, entries] of Object.entries(lookup)) {
    for (const [key, row] of Object.entries(entries)) rows.push({ section, key, row })
  }
  return rows
}

function snapshotRows() {
  return readTaxonomySnapshot(snapshotPath)
}

describe('taxonomy lookup', () => {
  it('every option the wall builder offers has a lookup row', () => {
    for (const [section, expected] of Object.entries(wallBuilderKeys())) {
      const actual = Object.keys(lookup[section] ?? {})
      const missing = [...expected].filter((k) => !actual.includes(k))
      const extra = actual.filter((k) => !expected.has(k))
      expect.soft({ section, missing, extra }).toEqual({ section, missing: [], extra: [] })
    }
    expect(Object.keys(lookup).sort()).toEqual(Object.keys(wallBuilderKeys()).sort())
  })

  it('every target_id is in the taxonomy snapshot', () => {
    const ids = new Set(snapshotRows().map((r) => r.target_id))
    const unknown = allRows()
      .filter(({ row }) => !ids.has(row.target_id))
      .map(({ section, key, row }) => `${section}.${key} -> ${row.target_id}`)
    expect(unknown).toEqual([])
  })

  it('every nearest row has a stands_in_for of at least 20 characters and every exact row has none', () => {
    const wrong = []
    for (const { section, key, row } of allRows()) {
      if (row.match === 'nearest') {
        if (typeof row.stands_in_for !== 'string' || row.stands_in_for.trim().length < 20) {
          wrong.push(`${section}.${key}: nearest without a stands_in_for of 20+ characters`)
        }
      } else if (row.match === 'exact') {
        if ('stands_in_for' in row) wrong.push(`${section}.${key}: exact with a stands_in_for`)
      } else {
        wrong.push(`${section}.${key}: match is "${row.match}"`)
      }
    }
    expect(wrong).toEqual([])
  })

  it('the fixed rows have exactly these target_ids', () => {
    const fixed = [
      ['framing', 'wood|2x6|16', 'wall.framing.stud_2x6_16oc', 'exact'],
      ['cavity_insulation', 'wood|Fiberglass Batt|2x6 R24', 'wall.cavity_insulation.r24_batt_2x6', 'exact'],
      ['continuous_insulation', 'XPS|1"', 'wall.continuous_insulation.xps_iv_1in', 'exact'],
      ['continuous_insulation', 'XPS|2"', 'wall.continuous_insulation.xps_iv_2in', 'exact'],
      ['continuous_insulation', 'XPS|1-1/2"', 'wall.continuous_insulation.xps_iv_1_5in', 'exact'],
      ['continuous_insulation', 'XPS|2-1/2"', 'wall.continuous_insulation.xps_iv_2_5in', 'exact'],
      ['continuous_insulation', 'XPS|3"', 'wall.continuous_insulation.xps_iv_3in', 'exact'],
      ['sheathing', 'osb_11', 'wall.sheathing.waferboard_osb_7_16in', 'exact'],
      ['cladding', 'vinyl_siding', 'wall.cladding.vinyl_siding', 'exact'],
      ['interior_finish', 'drywall', 'wall.interior_finish.gypsum_1_2in', 'exact'],
      ['rule_layers', 'vapourBarrier', 'wall.control_layer.poly_vapour_6mil', 'exact'],
      ['rule_layers', 'strapping', 'wall.strapping.1x3_16oc', 'exact'],
      ['continuous_insulation', 'Polyiso|2-1/2"', 'wall.continuous_insulation.isocyanurate_2in', 'nearest'],
      ['continuous_insulation', 'Polyiso|3"', 'wall.continuous_insulation.isocyanurate_2in', 'nearest'],
    ]
    for (const [section, key, targetId, match] of fixed) {
      const row = lookup[section]?.[key]
      expect.soft({ section, key, target_id: row?.target_id, match: row?.match }).toEqual({
        section,
        key,
        target_id: targetId,
        match,
      })
    }
  })

  it('the snapshot copy has 1,117 option rows and is byte-identical in content to the source file when that file is present', () => {
    const rows = snapshotRows()
    expect(rows).toHaveLength(1117)
    expect(rows.every((r) => r.record_type === 'option')).toBe(true)
    expect(builtIn.taxonomyIds).toEqual(rows.map((r) => r.target_id).sort())
    if (existsSync(SOURCE_CSV)) {
      expect(readFileSync(snapshotPath).equals(readFileSync(SOURCE_CSV))).toBe(true)
    }
  })

  it('PIC rows equal their Polyiso rows', () => {
    for (const thickness of Object.keys(continuousIns.Polyiso.thicknesses)) {
      const polyiso = lookup.continuous_insulation[`Polyiso|${thickness}`]
      expect(polyiso).toBeDefined()
      expect(lookup.continuous_insulation[`PIC|${thickness}`]).toEqual(polyiso)
      expect(lookup.interior_layer[`Polyiso|${thickness}`]).toEqual(polyiso)
      expect(lookup.interior_layer[`PIC|${thickness}`]).toEqual(polyiso)
    }
  })

  it('blown fills carry per_inch: true and ask for an ID the snapshot prices per inch', () => {
    const blown = new Set(Object.values(doubleStudData).flatMap((rows) => Object.values(rows).map((r) => r.material)))
    const perInchIds = new Set(
      snapshotRows()
        .filter((r) => r.pricing_model === 'r_per_in_fill')
        .map((r) => r.target_id),
    )
    const wrong = []
    for (const { section, key, row } of allRows()) {
      const isBlown =
        section === 'fill' || (section === 'cavity_insulation' && blown.has(key.split('|')[1]))
      if (isBlown && row.per_inch !== true) wrong.push(`${section}.${key}: blown fill without per_inch: true`)
      if (!isBlown && 'per_inch' in row) wrong.push(`${section}.${key}: per_inch on a fill that is not blown`)
      if (row.per_inch === true && !perInchIds.has(row.target_id)) {
        wrong.push(`${section}.${key}: ${row.target_id} is not priced per inch in the snapshot`)
      }
    }
    expect(wrong).toEqual([])
  })
})
