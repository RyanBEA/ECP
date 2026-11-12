// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { dirname, join } from 'path'
import { loadCost, readTaxonomySnapshot, SNAPSHOT_FILE } from './loadCost.js'

const HEADER = 'record_type,component_id,layer_id,layer_option_count,slug,target_id,label,pricing_model,display'
const SNAPSHOT = [
  HEADER,
  'option,wall,framing,2,stud_2x6_16oc,wall.framing.stud_2x6_16oc,2×6 stud @ 16 in OC,,"{""stud_size"": ""2x6"", ""spacing_in"": 16}"',
  'option,wall,framing,2,stud_2x6_24oc,wall.framing.stud_2x6_24oc,"Stud, 2×6 @ 24",,',
].join('\r\n')

function lookupDir(yaml, { snapshot = SNAPSHOT } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'loadlookup-'))
  writeFileSync(join(dir, 'taxonomy-lookup.yaml'), yaml)
  if (snapshot !== null) {
    mkdirSync(dirname(join(dir, SNAPSHOT_FILE)), { recursive: true })
    writeFileSync(join(dir, SNAPSHOT_FILE), snapshot)
  }
  return dir
}

const VALID = `framing:
  'wood|2x6|16': { target_id: wall.framing.stud_2x6_16oc, match: exact }
  'wood|2x6|19':
    target_id: wall.framing.stud_2x6_16oc
    match: nearest
    stands_in_for: 2x6 studs at 19 in, asked for as the 16 in item.
`

describe('loadCost: taxonomy lookup', () => {
  it('parses the snapshot as CSV, quoted commas and CRLF line endings included', () => {
    const dir = lookupDir(VALID)
    const rows = readTaxonomySnapshot(join(dir, SNAPSHOT_FILE))
    expect(rows).toHaveLength(2)
    expect(rows[0].display).toBe('{"stud_size": "2x6", "spacing_in": 16}')
    expect(rows[1].label).toBe('Stud, 2×6 @ 24')
    expect(rows[1].display).toBe('')
  })

  it('loads a valid lookup and the sorted snapshot IDs', () => {
    const c = loadCost(lookupDir(VALID))
    expect(c.taxonomyLookup.framing['wood|2x6|19'].match).toBe('nearest')
    expect(c.taxonomyIds).toEqual(['wall.framing.stud_2x6_16oc', 'wall.framing.stud_2x6_24oc'])
  })

  it('rejects a target_id that is not in the snapshot', () => {
    const dir = lookupDir(`framing:\n  'wood|2x6|16': { target_id: wall.framing.stud_2x6_12oc, match: exact }\n`)
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*stud_2x6_12oc/)
  })

  it('rejects an unknown section', () => {
    const dir = lookupDir(`framng:\n  'wood|2x6|16': { target_id: wall.framing.stud_2x6_16oc, match: exact }\n`)
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*framng/)
  })

  it('rejects an unknown key in a row', () => {
    const dir = lookupDir(
      `framing:\n  'wood|2x6|16': { target_id: wall.framing.stud_2x6_16oc, match: exact, note: x }\n`,
    )
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*note/)
  })

  it('rejects a nearest row without stands_in_for and an exact row with one', () => {
    const nearest = lookupDir(`framing:\n  'wood|2x6|19': { target_id: wall.framing.stud_2x6_16oc, match: nearest }\n`)
    expect(() => loadCost(nearest)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|19.*stands_in_for/)
    const exact = lookupDir(
      `framing:\n  'wood|2x6|16': { target_id: wall.framing.stud_2x6_16oc, match: exact, stands_in_for: because it is }\n`,
    )
    expect(() => loadCost(exact)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*stands_in_for/)
  })

  it('rejects a match other than exact or nearest, and per_inch other than true', () => {
    const match = lookupDir(`framing:\n  'wood|2x6|16': { target_id: wall.framing.stud_2x6_16oc, match: close }\n`)
    expect(() => loadCost(match)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*match/)
    const perInch = lookupDir(
      `framing:\n  'wood|2x6|16': { target_id: wall.framing.stud_2x6_16oc, match: exact, per_inch: yes please }\n`,
    )
    expect(() => loadCost(perInch)).toThrow(/taxonomy-lookup\.yaml.*wood\|2x6\|16.*per_inch/)
  })

  it('rejects a lookup whose snapshot is missing', () => {
    const dir = lookupDir(VALID, { snapshot: null })
    expect(() => loadCost(dir)).toThrow(/taxonomy-lookup\.yaml.*snapshot/)
  })
})
