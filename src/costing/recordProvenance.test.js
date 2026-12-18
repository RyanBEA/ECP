// @vitest-environment node
// Every quantity in the record names its own formula (M1, M5, M6, M7), the built-in values it uses are in the
// record with their sources, and every source path is a real key path in its YAML file.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { load } from 'js-yaml'
import { costHouse } from './index.js'
import builtIn from './builtIn.js'
import { INPUTS } from './exampleInputs.js'

const recordOf = (name) => costHouse(INPUTS[name])

const lineOf = (r, category, slot) => r.houses.design[category][category === 'aboveGroundWalls' ? 'layers' : 'items'].find((l) => l.slot === slot)

describe('each quantity names its own formula', () => {
  it('walls M1, windows and doors M5, below-grade walls M6, once-per-house items M7', async () => {
    const r = await recordOf('worked')
    expect(lineOf(r, 'aboveGroundWalls', 'cladding').quantity).toMatchObject({ formula: 'M1', of: ['quantities.opaqueWallAreaSqFt'] })
    expect(lineOf(r, 'windowsDoors', 'windows').quantity).toMatchObject({ formula: 'M5', of: ['quantities.working.windowAreaSqFt'] })
    expect(lineOf(r, 'windowsDoors', 'doors').quantity).toMatchObject({ formula: 'M5', of: ['inputs.houseDetails.storedHouse.exteriorDoors'] })
    expect(lineOf(r, 'belowGradeWalls', 'foundation').quantity).toMatchObject({ formula: 'M6', of: ['quantities.working.belowGradeWallSqFt'] })
    expect(lineOf(r, 'ventilation', 'hrv').quantity).toMatchObject({ value: 1, formula: 'M7', of: [] })
    expect(lineOf(r, 'waterHeating', 'venting').quantity).toMatchObject({ value: 1, formula: 'M7' })
  })

  it('the working areas: window and door area M5 (citing the area per door), below-grade wall M6', async () => {
    const r = await recordOf('worked')
    const w = r.quantities.working
    expect(w.windowAreaSqFt.formula).toBe('M5')
    expect(w.doorAreaSqFt).toMatchObject({ value: 40, formula: 'M5', of: ['inputs.houseDetails.storedHouse.exteriorDoors', 'inputs.houseDetails.areaPerDoorSqFt'] })
    expect(w.belowGradeWallSqFt.formula).toBe('M6')
    expect(r.inputs.houseDetails.areaPerDoorSqFt).toEqual({ value: 20, unit: 'sqft', kind: 'builtIn', from: 'data/cost/house-defaults.yaml#areaPerDoorSqFt' })
  })

  it('the HRV size class is in the record, from the bedrooms and the two settings tables, and the item cites it', async () => {
    const r = await recordOf('worked')
    expect(r.quantities.working.hrvSizeClassLs).toMatchObject({
      value: 45, unit: 'L/s', kind: 'calculated', formula: 'M7',
      of: ['inputs.houseDetails.storedHouse.bedrooms', 'settings.hrvMaxAirflowLsByBedrooms', 'settings.hrvSizeClassesLs'],
    })
    expect(r.settings.hrvMaxAirflowLsByBedrooms).toMatchObject({ kind: 'builtIn', from: 'data/cost/settings.yaml#hrv_max_airflow_ls_by_bedrooms' })
    expect(r.settings.hrvSizeClassesLs).toMatchObject({ value: [30, 45, 75], kind: 'builtIn', from: 'data/cost/settings.yaml#hrv_size_classes_ls' })
    expect(lineOf(r, 'ventilation', 'hrv').item.value.context.airflow_ls).toBe(45)
    expect(lineOf(r, 'ventilation', 'hrv').contextFrom).toEqual({ airflow_ls: 'quantities.working.hrvSizeClassLs' })
    // Typical Tier 2's electric tank takes the stored house's tank size.
    const tank = r.houses.baseline.waterHeating.items.find((l) => l.slot === 'waterHeater')
    expect(tank.contextFrom).toEqual({ tank_size_gal: 'inputs.houseDetails.storedHouse.tankSizeGal' })
  })
})

// Whether `path` (e.g. "houses.singleDetached.2.under2000.frontageFt", "dhwGas|0.92[3]", "[4]") names a value in data.
// Keys may hold dots, so every key that fits is tried.
function resolves(data, path) {
  if (path === '') return true
  if (Array.isArray(data)) {
    const m = /^\[(\d+)\]\.?(.*)$/.exec(path)
    return Boolean(m) && Number(m[1]) < data.length && resolves(data[Number(m[1])], m[2])
  }
  if (data === null || typeof data !== 'object') return false
  return Object.keys(data).some((k) => path === k
    || (path.startsWith(`${k}.`) && resolves(data[k], path.slice(k.length + 1)))
    || (path.startsWith(`${k}[`) && resolves(data[k], path.slice(k.length))))
}

function froms(value, out = []) {
  if (Array.isArray(value)) value.forEach((v) => froms(v, out))
  else if (value && typeof value === 'object') {
    if (value.kind === 'builtIn' && typeof value.from === 'string') out.push(value.from)
    Object.values(value).forEach((v) => froms(v, out))
  }
  return out
}

const yamlOf = (file) => load(readFileSync(new URL(`../../data/cost/${file}.yaml`, import.meta.url), 'utf8'))

describe('every built-in source is a real YAML key path', () => {
  it.each(Object.keys(INPUTS))('%s', async (name) => {
    const r = await costHouse(INPUTS[name])
    const paths = [...new Set(froms(r))]
    expect(paths.length).toBeGreaterThan(0)
    for (const from of paths) {
      const m = /^data\/cost\/([a-z-]+)\.yaml#(.+)$/.exec(from)
      expect(m, from).not.toBeNull()
      expect(resolves(yamlOf(m[1]), m[2]), from).toBe(true)
    }
  })

  it('an assumed wall cites its row of assumed-walls.yaml', async () => {
    const r = await recordOf('mini')
    const { assumedWall } = r.houses.design.aboveGroundWalls
    const at = builtIn.assumedWalls.findIndex((w) => w.rsiLevel === 3.96)
    expect(assumedWall.from).toBe(`data/cost/assumed-walls.yaml#[${at}]`)
  })
})

describe('the below-grade wall that does not apply says why in YAML words', () => {
  it('on a slab and on a crawl space', async () => {
    const slab = await recordOf('slab')
    expect(slab.houses.design.belowGradeWalls.reason).toBe(builtIn.displayWords.pick_words.noBelowGrade.slab)
    const crawl = await recordOf('zero')
    expect(crawl.houses.design.belowGradeWalls.reason).toBe(builtIn.displayWords.pick_words.noBelowGrade.crawlSpace)
  })
})
