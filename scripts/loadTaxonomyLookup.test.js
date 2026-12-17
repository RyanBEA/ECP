// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { loadCost, REFERENCE_FILE } from './loadCost.js'

const REFERENCE = JSON.stringify({
  'wall.framing.stud_2x6_24oc': 'per_sqft_wall',
  'wall.framing.stud_2x6_16oc': 'per_sqft_wall',
  'ventilation.hrv.unit': 'per_dwelling_unit',
})

function lookupDir(yaml, { reference = REFERENCE } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'loadlookup-'))
  writeFileSync(join(dir, 'taxonomy-lookup.yaml'), yaml)
  if (reference !== null) {
    mkdirSync(dirname(join(dir, REFERENCE_FILE)), { recursive: true })
    writeFileSync(join(dir, REFERENCE_FILE), reference)
  }
  return dir
}

const STUD = '{ target_id: wall.framing.stud_2x6_16oc, takeoff_unit: per_sqft_wall, match: exact }'
const walls = (row = STUD, section = 'framing', key = 'wood|2x6|16') =>
  `aboveGroundWalls:\n  ${section}:\n    '${key}': ${row}\n`
const HRV = `ventilation:
  '75':
    - { slot: hrv, description: 'HRV, 75% SRE', target_id: ventilation.hrv.unit, takeoff_unit: per_dwelling_unit, match: exact, context: { sensible_recovery_pct: 75 }, house_context: [airflow_ls] }
`

describe('loadCost: taxonomy lookup', () => {
  it('loads a valid lookup and the sorted reference IDs', () => {
    const c = loadCost(lookupDir(walls() + HRV))
    expect(c.taxonomyLookup.aboveGroundWalls.framing['wood|2x6|16'].target_id).toBe('wall.framing.stud_2x6_16oc')
    expect(c.taxonomyLookup.ventilation['75'][0].house_context).toEqual(['airflow_ls'])
    expect(c.taxonomyIds).toEqual(['ventilation.hrv.unit', 'wall.framing.stud_2x6_16oc', 'wall.framing.stud_2x6_24oc'])
  })

  it('rejects a target_id that is not in the reference', () => {
    const dir = lookupDir(walls('{ target_id: wall.framing.stud_2x6_12oc, takeoff_unit: per_sqft_wall, match: exact }'))
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*stud_2x6_12oc/)
  })

  it('rejects a takeoff_unit other than the reference gives for the item', () => {
    const dir = lookupDir(walls('{ target_id: wall.framing.stud_2x6_16oc, takeoff_unit: per_opening, match: exact }'))
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*per_opening.*per_sqft_wall/)
  })

  it('rejects an unknown category section and an unknown above-ground section', () => {
    expect(() => loadCost(lookupDir(`framing:\n  'wood|2x6|16': ${STUD}\n`))).toThrow(/taxonomy-lookup\.yaml.*framing/)
    expect(() => loadCost(lookupDir(walls(STUD, 'framng')))).toThrow(/taxonomy-lookup\.yaml.*framng/)
  })

  it('rejects an unknown key in a row, stands_in_for included', () => {
    const note = lookupDir(walls('{ target_id: wall.framing.stud_2x6_16oc, takeoff_unit: per_sqft_wall, match: exact, note: x }'))
    expect(() => loadCost(note)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*note/)
    const standsIn = lookupDir(walls('{ target_id: wall.framing.stud_2x6_16oc, takeoff_unit: per_sqft_wall, match: exact, stands_in_for: because }'))
    expect(() => loadCost(standsIn)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*stands_in_for/)
  })

  it('rejects a match other than exact, nearest included, and per_inch other than true', () => {
    const nearest = lookupDir(walls('{ target_id: wall.framing.stud_2x6_16oc, takeoff_unit: per_sqft_wall, match: nearest }'))
    expect(() => loadCost(nearest)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*match/)
    const perInch = lookupDir(walls('{ target_id: wall.framing.stud_2x6_16oc, takeoff_unit: per_sqft_wall, match: exact, per_inch: yes please }'))
    expect(() => loadCost(perInch)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*per_inch/)
  })

  it('rejects context on a wall row', () => {
    const dir = lookupDir(walls('{ target_id: wall.framing.stud_2x6_16oc, takeoff_unit: per_sqft_wall, match: exact, context: { layer_role: main_wall } }'))
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*context/)
  })

  it('rejects an item row without a slot or description, and a house_context it cannot fill', () => {
    const noSlot = lookupDir(HRV.replace('slot: hrv, ', ''))
    expect(() => loadCost(noSlot)).toThrow(/taxonomy-lookup\.yaml.*ventilation\.75.*slot/)
    const badHouse = lookupDir(HRV.replace('[airflow_ls]', '[bedrooms]'))
    expect(() => loadCost(badHouse)).toThrow(/taxonomy-lookup\.yaml.*ventilation\.75.*bedrooms/)
  })

  it('rejects a lookup whose reference is missing', () => {
    const dir = lookupDir(walls(), { reference: null })
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*reference/)
  })
})
