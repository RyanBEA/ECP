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

describe('loadCost', () => {
  it('loads the three files with the exact values above', () => {
    const c = loadCost()
    expect(c.settings).toEqual({
      region: 'CA-NS',
      year: 2026,
      construction_context: 'new_construction',
      wall_takeoff_unit: 'per_sqft_wall',
      rounding_unit_dollars: 500,
      detail_rounding_unit_dollars: 50,
      hrv_max_airflow_ls_by_bedrooms: { 1: 24, 2: 28, 3: 32, 4: 38, 5: 45 },
      hrv_size_classes_ls: [30, 45, 75],
    })
    expect(c.houseDefaults.sizeThresholdSqFt).toEqual({ singleDetached: 2000, rowEnd: 2000, rowMiddle: 2000 })
    expect(c.houseDefaults.windowsFractions).toEqual({ fewer: 0.14, typical: 0.195, more: 0.25 })
    expect(c.houseDefaults.areaPerDoorSqFt).toBe(20)
    expect(Object.keys(c.houseDefaults.houses)).toHaveLength(13)
    expect(c.houseDefaults.houses['singleDetached.2.under2000']).toEqual({
      id: 'singleDetached.2.under2000',
      frontageFt: 33,
      depthFt: 30,
      storeyHeightFt: 9,
      rimJoistHeightFt: 1,
      basementWallHeightFt: 8,
      partyWalls: 0,
      exteriorDoors: 2,
      bedrooms: 3,
      tankSizeGal: 50,
      floorAreaSqFt: 1980,
    })
    expect(c.houseDefaults.houses.miniHome).toMatchObject({
      frontageFt: 16, depthFt: 72, storeyHeightFt: 8, bedrooms: 2, tankSizeGal: 40, floorAreaSqFt: 1152,
    })
    expect(c.houseDefaults.legacy).toBeUndefined()
    expect(c.layerRules).toEqual({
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
      'strapping:\n  adds: strapping\n  description: 1x3 strapping\n  applies_to: [wood, brick]\n  when: always\n',
    )
    expect(() => loadCost(dir)).toThrow(/layer-rules\.yaml.*brick/)
  })

  describe('stored houses', () => {
    const withHouse = (id, over) => {
      const data = load(readFileSync(join(defaultCostDir, 'house-defaults.yaml'), 'utf8'))
      Object.assign(data.houses[id], over)
      return tempDirWith('house-defaults.yaml', dump(data))
    }

    it('rejects a house whose door area is not below its openings at the fewer band', () => {
      const dir = withHouse('singleDetached.2.under2000', { exteriorDoors: 40 })
      expect(() => loadCost(dir)).toThrow(/house-defaults\.yaml.*singleDetached\.2\.under2000.*door area/)
    })

    it('rejects a floorAreaSqFt that is not frontage x depth x storeys', () => {
      const dir = withHouse('singleDetached.2.under2000', { floorAreaSqFt: 1000 })
      expect(() => loadCost(dir)).toThrow(/house-defaults\.yaml.*floorAreaSqFt.*1980/)
    })
  })
})
