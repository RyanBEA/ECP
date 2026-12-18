// @vitest-environment node
// An own price is filed under an option and a slot, so a slot may name only one row of an option's list.
import { describe, it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { loadCost, REFERENCE_FILE } from './loadCost.js'

const REFERENCE = JSON.stringify({ 'ventilation.hrv.unit': 'per_dwelling_unit' })
const ROW = "{ slot: hrv, description: 'HRV', target_id: ventilation.hrv.unit, takeoff_unit: per_dwelling_unit, match: exact }"

function lookupDir(yaml) {
  const dir = mkdtempSync(join(tmpdir(), 'loadslots-'))
  writeFileSync(join(dir, 'taxonomy-lookup.yaml'), yaml)
  mkdirSync(dirname(join(dir, REFERENCE_FILE)), { recursive: true })
  writeFileSync(join(dir, REFERENCE_FILE), REFERENCE)
  return dir
}

describe('loadCost: one row per slot in an option list', () => {
  it('loads a list whose slots differ', () => {
    expect(() => loadCost(lookupDir(`ventilation:\n  '75':\n    - ${ROW}\n`))).not.toThrow()
  })
  it('rejects a slot that appears twice in one list', () => {
    expect(() => loadCost(lookupDir(`ventilation:\n  '75':\n    - ${ROW}\n    - ${ROW}\n`))).toThrow(/slot "hrv" appears twice in "ventilation\.75"/)
  })
})
