// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { load, dump } from 'js-yaml'
import { readFileSync } from 'fs'
import { loadCost, defaultCostDir } from './loadCost.js'

function tempDirWith(filename, text) {
  const dir = mkdtempSync(join(tmpdir(), 'loadcost-'))
  writeFileSync(join(dir, filename), text)
  return dir
}

const settings = (over = {}) => {
  const v = {
    region: 'CA-NS', year: 2026, construction_context: 'new_construction',
    wall_takeoff_unit: 'per_sqft_wall', rounding_unit_dollars: 500, detail_rounding_unit_dollars: 50,
    hrv_max_airflow_ls_by_bedrooms: '{1: 24, 2: 28, 3: 32, 4: 38, 5: 45}', hrv_size_classes_ls: '[30, 45, 75]', ...over,
  }
  return Object.entries(v).map(([k, x]) => `${k}: ${x}`).join('\n') + '\n'
}
// The real house-defaults file with the stored house singleDetached.2.under2000 changed by `over`.
const STORED = 'singleDetached.2.under2000'
const house = (over = {}) => {
  const data = load(readFileSync(join(defaultCostDir, 'house-defaults.yaml'), 'utf8'))
  Object.assign(data.houses[STORED], over)
  return dump(data)
}
// The real house-defaults file with the windows band `band` set to `fraction`.
const windows = (band, fraction) => {
  const data = load(readFileSync(join(defaultCostDir, 'house-defaults.yaml'), 'utf8'))
  data.windowsFractions[band] = fraction
  return dump(data)
}

describe('loader ranges', () => {
  it('rejects rounding_unit_dollars of 0 and a negative one', () => {
    expect(() => loadCost(tempDirWith('settings.yaml', settings({ rounding_unit_dollars: 0 })))).toThrow(
      /settings\.yaml.*rounding_unit_dollars.*0/)
    expect(() => loadCost(tempDirWith('settings.yaml', settings({ rounding_unit_dollars: -5 })))).toThrow(
      /rounding_unit_dollars/)
  })

  it('rejects a year that is not an integer', () => {
    expect(() => loadCost(tempDirWith('settings.yaml', settings({ year: 2026.5 })))).toThrow(/settings\.yaml.*year/)
  })

  it.each([
    ['frontageFt', -30], ['depthFt', 0], ['storeyHeightFt', 0], ['rimJoistHeightFt', -1],
  ])('rejects stored house %s = %s, naming the key', (key, value) => {
    const dir = tempDirWith('house-defaults.yaml', house({ [key]: value }))
    expect(() => loadCost(dir)).toThrow(new RegExp(`house-defaults\\.yaml.*houses\\.singleDetached\\.2\\.under2000\\.${key}`))
  })

  it.each([1.5, 1, -0.1])('rejects windows band fraction %s, naming the key', (fraction) => {
    const dir = tempDirWith('house-defaults.yaml', windows('typical', fraction))
    expect(() => loadCost(dir)).toThrow(/house-defaults\.yaml.*windowsFractions\.typical/)
  })

  it('accepts a rim joist height of 0', () => {
    const dir = tempDirWith('house-defaults.yaml', house({ rimJoistHeightFt: 0 }))
    expect(loadCost(dir).houseDefaults.houses[STORED].rimJoistHeightFt).toBe(0)
  })

  it('rejects a negative continuous insulation threshold', () => {
    const dir = tempDirWith('layer-rules.yaml',
      'strapping:\n  adds: strapping\n  description: 1x3 strapping\n  applies_to: [wood]\n  when:\n    exterior_continuous_insulation_in_at_least: -1\n')
    expect(() => loadCost(dir)).toThrow(/layer-rules\.yaml.*exterior_continuous_insulation_in_at_least/)
  })
})
