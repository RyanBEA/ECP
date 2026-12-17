// @vitest-environment node
// The stand-in answers by unit and by context (cost tab design 5.3, 5.5, 8).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { answer } from './index.js'
import table from './table.json'

const here = dirname(fileURLToPath(import.meta.url))
const reference = JSON.parse(readFileSync(join(here, '../../data/cost/reference/ecp-measures-2026-12-11-ids.json'), 'utf8'))

const request = (targets) => ({ region: 'CA-NS', year: 2026, construction_context: 'new_construction', targets })
const ask = async (itemId, takeoffUnit, context) => {
  const { estimates } = await answer(request([{ target_id: itemId, takeoff_unit: takeoffUnit, ...(context && { context }) }]))
  return estimates[0]
}
const HRV = 'ventilation.hrv.unit'
const hrv = (sre, airflow) => ask(HRV, 'per_dwelling_unit', { sensible_recovery_pct: sre, airflow_ls: airflow })
const heater = (id, context) => ask(id, 'per_dwelling_unit', context)

describe('units across the seam', () => {
  it('every row has the unit the measures list gives its ID (the two kept for piece 1 are wall rows)', () => {
    const kept = ['wall.cladding.wood_bevel', 'wall.control_layer.poly_vapour_6mil']
    for (const [id, row] of Object.entries(table)) {
      expect(row.takeoff_unit, id).toBe(reference[id] ?? 'per_sqft_wall')
    }
    expect(Object.keys(table).filter((id) => !(id in reference)).sort()).toEqual(kept)
  })

  it('a target sent with the wrong unit gets no_estimate that names both units', async () => {
    for (const [id, unit, wrongUnit, context] of [
      ['window.window_unit.double_vinyl', 'per_sqft_window', 'per_opening', { glazing: 'double', frame_material: 'vinyl', usi: 1.61 }],
      ['door.door_type.steel_polystyrene_core', 'per_opening', 'per_sqft_window', { usi: 1.61 }],
      ['wall.framing.stud_2x6_16oc', 'per_sqft_wall', 'per_sqft_basement_wall', undefined],
      ['basement_wall.framing.stud_2x6_24oc', 'per_sqft_basement_wall', 'per_sqft_wall', undefined],
      [HRV, 'per_dwelling_unit', 'per_sqft_wall', { sensible_recovery_pct: 65, airflow_ls: 45 }],
    ]) {
      expect((await ask(id, unit, context)).no_estimate, `${id} in ${unit}`).toBeUndefined()
      const entry = await ask(id, wrongUnit, context)
      expect(entry.no_estimate, id).toBe(true)
      expect(entry.derivation).toContain(unit)
      expect(entry.derivation).toContain(wrongUnit)
    }
  })

  it('a target with no unit at all gets no_estimate', async () => {
    const { estimates } = await answer(request([{ target_id: 'wall.framing.stud_2x6_16oc' }]))
    expect(estimates[0].no_estimate).toBe(true)
  })

  it('the entry echoes the unit asked', async () => {
    expect((await ask('window.window_unit.triple_vinyl', 'per_sqft_window', { glazing: 'triple', frame_material: 'vinyl', usi: 1.22 })).takeoff_unit).toBe('per_sqft_window')
  })
})

describe('answers vary with context', () => {
  it('an HRV answer differs between sensible recovery 60, 65 and 75', async () => {
    const amounts = (await Promise.all([60, 65, 75].map((s) => hrv(s, 45)))).map((e) => e.amount_overall)
    expect(new Set(amounts).size).toBe(3)
  })

  it('an HRV answer differs between airflow 30 and 45 (and 75)', async () => {
    const amounts = (await Promise.all([30, 45, 75].map((a) => hrv(65, a)))).map((e) => e.amount_overall)
    expect(new Set(amounts).size).toBe(3)
  })

  it('water heater answers differ by UEF and by tank size', async () => {
    const commercial = 'domestic_hot_water.water_heater.propane_tank_commercial'
    const byUef = await Promise.all([0.79, 0.85].map((uef) => heater(commercial, { uef, tank_size_gal: 50 })))
    expect(byUef[0].amount_overall).not.toBe(byUef[1].amount_overall)
    const byTank = await Promise.all([40, 50, 60].map((t) => heater(commercial, { uef: 0.79, tank_size_gal: t })))
    expect(new Set(byTank.map((e) => e.amount_overall)).size).toBe(3)
    const electric = await Promise.all([40, 50, 60].map((t) => heater('domestic_hot_water.water_heater.electric_tank', { tank_size_gal: t })))
    expect(new Set(electric.map((e) => e.amount_overall)).size).toBe(3)
    const heatPump = await Promise.all([40, 60].map((t) => heater('domestic_hot_water.water_heater.heat_pump', { ef: 2.35, tank_size_gal: t })))
    expect(heatPump[0].amount_overall).not.toBe(heatPump[1].amount_overall)
  })

  it('windows, doors, air sealing and venting answer by their context', async () => {
    const win = await Promise.all([1.44, 1.61].map((usi) => ask('window.window_unit.double_vinyl', 'per_sqft_window', { glazing: 'double', frame_material: 'vinyl', usi })))
    expect(win[0].amount_overall).not.toBe(win[1].amount_overall)
    const door = await Promise.all([1.22, 1.44, 1.61].map((usi) => ask('door.door_type.steel_polystyrene_core', 'per_opening', { usi })))
    expect(new Set(door.map((e) => e.amount_overall)).size).toBe(3)
    const seal = await Promise.all([0.6, 1, 1.5, 2, 2.5].map((a) => ask('air_tightness.air_sealing.air_seal_detailing', 'per_dwelling_unit', { ach50_target: a })))
    expect(new Set(seal.map((e) => e.amount_overall)).size).toBe(5)
    const vent = await Promise.all(['storage', 'tankless'].map((configuration) => ask('domestic_hot_water.venting.fuel_fired', 'per_dwelling_unit', { configuration })))
    expect(vent[0].amount_overall).not.toBe(vent[1].amount_overall)
  })

  it('a context value the row has no answer for, or no context at all, gets no_estimate naming the key', async () => {
    const odd = await hrv(70, 45)
    expect(odd.no_estimate).toBe(true)
    expect(odd.derivation).toContain('sensible_recovery_pct')
    const none = await ask(HRV, 'per_dwelling_unit', undefined)
    expect(none.no_estimate).toBe(true)
  })

  it('a context-priced answer is the same every time it is asked', async () => {
    expect(await hrv(65, 45)).toEqual(await hrv(65, 45))
  })
})

describe('retired items', () => {
  it('the table has no row for an item left off the measures list, except the two piece 1 still draws on', () => {
    for (const id of ['wall.cavity_insulation.mineral_fibre_r2_7_per_in', 'wall.framing.concrete_6_25in_2layer_eps_ii', 'wall.framing.steel_2x4in', 'wall.framing.steel_2x6in']) {
      expect(table[id], id).toBeUndefined()
    }
  })
})

describe('material and labour in the table', () => {
  it('a table row gives both material and labour or neither', () => {
    for (const [id, row] of Object.entries(table)) {
      expect('amount_material' in row, id).toBe('amount_labour' in row)
    }
  })
})
