// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { loadCost } from './loadCost.js'

function tempDirWith(filename, text) {
  const dir = mkdtempSync(join(tmpdir(), 'loadcost-'))
  writeFileSync(join(dir, filename), text)
  return dir
}

describe('loadCost', () => {
  it('loads the three files with the exact values above', () => {
    const c = loadCost()
    expect(c.settings).toEqual({
      region: 'CA-NS',
      year: 2026,
      construction_context: 'new_construction',
      wall_takeoff_unit: 'per_sqft_wall',
      rounding_unit_dollars: 500,
    })
    expect(c.houseDefaults).toEqual({
      singleDetached: {
        storeys: 2,
        footprintLengthFt: 33,
        footprintWidthFt: 30,
        storeyHeightFt: 9,
        glazingFraction: 0.17,
        rimJoistCount: 2,
        rimJoistHeightFt: 1,
      },
    })
    expect(c.layerRules).toEqual({
      vapour_barrier: {
        adds: 'vapourBarrier',
        description: '6 mil poly',
        applies_to: ['wood', 'steel'],
        when: 'always',
      },
      strapping: {
        adds: 'strapping',
        description: '1x3 strapping',
        applies_to: ['wood', 'steel'],
        when: { exterior_continuous_insulation_in_at_least: 1.5 },
      },
    })
  })

  it('rejects an unknown key', () => {
    const dir = tempDirWith('settings.yaml', 'regoin: CA-NS\n')
    expect(() => loadCost(dir)).toThrow(/settings\.yaml.*regoin/)
  })

  it('rejects a missing required key', () => {
    const dir = tempDirWith(
      'settings.yaml',
      'region: CA-NS\nyear: 2026\nconstruction_context: new_construction\nwall_takeoff_unit: per_sqft_wall\n',
    )
    expect(() => loadCost(dir)).toThrow(/settings\.yaml.*rounding_unit_dollars/)
  })

  it('rejects a wrong type', () => {
    const dir = tempDirWith(
      'settings.yaml',
      'region: CA-NS\nyear: "2026"\nconstruction_context: new_construction\nwall_takeoff_unit: per_sqft_wall\nrounding_unit_dollars: 500\n',
    )
    expect(() => loadCost(dir)).toThrow(/settings\.yaml.*year/)
  })

  it('rejects a layer rule naming a wall type other than wood, steel, icf', () => {
    const dir = tempDirWith(
      'layer-rules.yaml',
      'vapour_barrier:\n  adds: vapourBarrier\n  description: 6 mil poly\n  applies_to: [wood, brick]\n  when: always\n',
    )
    expect(() => loadCost(dir)).toThrow(/layer-rules\.yaml.*brick/)
  })
})
