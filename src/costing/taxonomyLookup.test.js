// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import builtIn from './builtIn.js'
import { defaultCostDir, REFERENCE_FILE } from '../../scripts/loadCost.js'
import wallData from '../data/generated/wall-data.json'
import continuousIns from '../data/generated/continuous-ins.json'
import boundaryOptions from '../data/generated/boundary-options.json'
import icfData from '../data/generated/icf-data.json'
import doubleStudData from '../data/generated/double-stud-data.json'

// The measures list the reference file is copied from (read-only clone of Volta's repository).
const SOURCE_JSON =
  '/opt/ecp/btzx-cost-system-proto/mappings/ecp/ecp-measures-2026-12-11/ecp-tool-measures-2026-12-11.json'
const reference = JSON.parse(readFileSync(join(defaultCostDir, REFERENCE_FILE), 'utf8'))
const lookup = builtIn.taxonomyLookup
const walls = lookup.aboveGroundWalls
const SECTIONS = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']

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
  const plates = new Set()
  for (const rows of Object.values(doubleStudData)) {
    for (const row of Object.values(rows)) {
      fill.add(row.material)
      plates.add(row.plate)
    }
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
    gap_fill: fill,
    plates,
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

// Every row of the lookup and of the water heater parts, with where it is.
function allRows() {
  const rows = []
  const add = (where, row) => rows.push({ where, row })
  for (const [section, rowsByKey] of Object.entries(walls)) {
    for (const [key, row] of Object.entries(rowsByKey)) add(`aboveGroundWalls.${section}.${key}`, row)
  }
  for (const [key, row] of Object.entries(lookup.belowGradeWalls)) add(`belowGradeWalls.${key}`, row)
  for (const category of ['windowsDoors', 'airtightness', 'ventilation', 'waterHeating']) {
    for (const [key, list] of Object.entries(lookup[category])) list.forEach((row, i) => add(`${category}.${key}[${i}]`, row))
  }
  for (const [heater, list] of Object.entries(builtIn.waterHeaterParts)) {
    list.forEach((row, i) => add(`water-heater-parts.${heater}[${i}]`, row))
  }
  return rows
}

describe('taxonomy lookup', () => {
  it('has the six category sections', () => {
    expect(Object.keys(lookup).sort()).toEqual([...SECTIONS].sort())
  })

  it('every option the wall builder offers has an above-ground lookup row', () => {
    for (const [section, expected] of Object.entries(wallBuilderKeys())) {
      const actual = Object.keys(walls[section] ?? {})
      const missing = [...expected].filter((k) => !actual.includes(k))
      const extra = actual.filter((k) => !expected.has(k))
      expect.soft({ section, missing, extra }).toEqual({ section, missing: [], extra: [] })
    }
    expect(Object.keys(walls).sort()).toEqual(Object.keys(wallBuilderKeys()).sort())
  })

  it('every target_id is in the measures-list reference with the same takeoff_unit', () => {
    const wrong = allRows()
      .filter(({ row }) => reference[row.target_id] !== row.takeoff_unit)
      .map(({ where, row }) => `${where} -> ${row.target_id} (${row.takeoff_unit}); reference: ${reference[row.target_id]}`)
    expect(wrong).toEqual([])
  })

  it('every row is an exact match: no nearest rows and no stands_in_for (Ryan, 2026-12-11)', () => {
    const wrong = allRows()
      .filter(({ row }) => row.match !== 'exact' || 'stands_in_for' in row)
      .map(({ where, row }) => `${where}: match ${row.match}`)
    expect(wrong).toEqual([])
  })

  it('above-ground and below-grade wall rows send no context', () => {
    const withContext = allRows().filter(({ where, row }) => /^(aboveGround|belowGrade)Walls/.test(where) && 'context' in row)
    expect(withContext).toEqual([])
  })

  it('the fixed rows have exactly these target_ids', () => {
    const fixed = [
      ['framing', 'wood|2x6|16', 'wall.framing.stud_2x6_16oc'],
      ['framing', 'wood|2x4|16', 'wall.framing.stud_2x4_16oc'],
      ['framing', 'wood|2x12|19', 'wall.framing.stud_2x12_19oc'],
      ['framing', 'steel|2x3-5/8|16', 'wall.framing.steel_2x4in_16oc'],
      ['framing', 'steel|2x6|24', 'wall.framing.steel_2x6in_24oc'],
      ['service_framing', '2x6|19', 'wall.framing.stud_2x6_19oc_service'],
      ['cavity_insulation', 'wood|Fiberglass Batt|2x6 R24', 'wall.cavity_insulation.r24_batt_2x6'],
      ['cavity_insulation', 'wood|Mineral Wool Batt|2x8 R28', 'wall.cavity_insulation.r28_mineral_wool_batt_2x8'],
      ['cavity_insulation', 'steel|Loose Fill Fiberglass|2x6', 'wall.cavity_insulation.blown_fiberglass_r4_2_per_in'],
      ['cavity_insulation', 'wood|Dense Pack Cellulose|2x4', 'wall.cavity_insulation.dense_pack_cellulose_r3_7_per_in'],
      ['fill', 'Loose Fill Cellulose', 'wall.cavity_insulation.blown_cellulose_r3_6_per_in'],
      ['gap_fill', 'Loose Fill Cellulose', 'wall.continuous_insulation.blown_cellulose_r3_6_per_in'],
      ['gap_fill', 'Loose Fill Fiberglass', 'wall.continuous_insulation.blown_fiberglass_r4_2_per_in'],
      ['plates', '2x10', 'wall.framing.double_stud_plates_2x10'],
      ['continuous_insulation', 'XPS|1"', 'wall.continuous_insulation.xps_iv_1in'],
      ['continuous_insulation', 'XPS|2"', 'wall.continuous_insulation.xps_iv_2in'],
      ['continuous_insulation', 'XPS|1-1/2"', 'wall.continuous_insulation.xps_iv_1_5in'],
      ['continuous_insulation', 'XPS|2-1/2"', 'wall.continuous_insulation.xps_iv_2_5in'],
      ['continuous_insulation', 'XPS|3"', 'wall.continuous_insulation.xps_iv_3in'],
      ['continuous_insulation', 'EPS|2-1/2"', 'wall.continuous_insulation.eps_i_2_5in'],
      ['continuous_insulation', 'Polyiso|3"', 'wall.continuous_insulation.isocyanurate_3in'],
      ['continuous_insulation', 'Mineral Wool (Rock Wool)|1-1/2"', 'wall.continuous_insulation.mineral_wool_board_1_5in_r6'],
      ['continuous_insulation', 'Mineral Wool (Glass Fibre)|3"', 'wall.continuous_insulation.semi_rigid_fiberglass_3in'],
      ['sheathing', 'osb_11', 'wall.sheathing.waferboard_osb_7_16in'],
      ['cladding', 'vinyl_siding', 'wall.cladding.vinyl_siding'],
      ['cladding', 'wood_bevel_200', 'wall.cladding.wood_bevel_8in'],
      ['cladding', 'wood_bevel_250', 'wall.cladding.wood_bevel_10in'],
      ['icf_form', '3-1/8"', 'wall.framing.icf_eps_3_125in'],
      ['interior_finish', 'drywall', 'wall.interior_finish.gypsum_1_2in'],
      ['rule_layers', 'strapping', 'wall.strapping.1x3_16oc'],
    ]
    for (const [section, key, targetId] of fixed) {
      const row = walls[section]?.[key]
      expect.soft({ section, key, target_id: row?.target_id, takeoff_unit: row?.takeoff_unit }).toEqual({
        section, key, target_id: targetId, takeoff_unit: 'per_sqft_wall',
      })
    }
  })

  it('the reference file has the 212 items of the measures list and equals the source when it is present', () => {
    expect(Object.keys(reference)).toHaveLength(212)
    expect(builtIn.taxonomyIds).toEqual(Object.keys(reference).sort())
    if (existsSync(SOURCE_JSON)) {
      const { items } = JSON.parse(readFileSync(SOURCE_JSON, 'utf8'))
      expect(reference).toEqual(Object.fromEntries(items.map((i) => [i.target_id, i.takeoff_unit])))
    }
  })

  it('PIC rows equal their Polyiso rows', () => {
    for (const thickness of Object.keys(continuousIns.Polyiso.thicknesses)) {
      const polyiso = walls.continuous_insulation[`Polyiso|${thickness}`]
      expect(polyiso).toBeDefined()
      expect(walls.continuous_insulation[`PIC|${thickness}`]).toEqual(polyiso)
      expect(walls.interior_layer[`Polyiso|${thickness}`]).toEqual(polyiso)
      expect(walls.interior_layer[`PIC|${thickness}`]).toEqual(polyiso)
    }
  })

  it('blown fills, and only they, carry per_inch: true and ask for a per-inch item', () => {
    const blown = new Set(Object.values(doubleStudData).flatMap((rows) => Object.values(rows).map((r) => r.material)))
    const wrong = []
    for (const [section, rows] of Object.entries(walls)) {
      for (const [key, row] of Object.entries(rows)) {
        const isBlown = section === 'fill' || section === 'gap_fill' ||
          (section === 'cavity_insulation' && blown.has(key.split('|')[1]))
        if (isBlown !== (row.per_inch === true)) wrong.push(`${section}.${key}: per_inch ${row.per_inch}`)
        if (row.per_inch && !row.target_id.endsWith('_per_in')) wrong.push(`${section}.${key}: ${row.target_id} is not per inch`)
      }
    }
    expect(wrong).toEqual([])
  })

  it('a double stud fill asks for a stud-cavity item in the rows and a continuous-insulation item in the gap', () => {
    for (const material of Object.keys(walls.fill)) {
      expect(walls.fill[material].target_id).toMatch(/^wall\.cavity_insulation\./)
      expect(walls.gap_fill[material].target_id).toMatch(/^wall\.continuous_insulation\./)
      expect(walls.fill[material].target_id.split('.')[2]).toBe(walls.gap_fill[material].target_id.split('.')[2])
    }
  })
})
