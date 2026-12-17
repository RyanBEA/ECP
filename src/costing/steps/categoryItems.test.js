// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import builtIn from '../builtIn.js'
import { storedHouse } from './storedHouse.js'
import categoryItems from './categoryItems.js'
import { categories } from '../../data/ecpData.js'
import { defaultCostDir, REFERENCE_FILE } from '../../../scripts/loadCost.js'

const reference = JSON.parse(readFileSync(join(defaultCostDir, REFERENCE_FILE), 'utf8'))
const worked = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const stored = (d = {}) => storedHouse({ ...worked, ...d }, builtIn)
const items = (category, pick, d) => categoryItems(category, pick, stored(d), builtIn)
const ids = (r) => r.items.map((i) => i.item.itemId)
const card = (id) => categories.find((c) => c.id === id).options.map((o) => o.value)

// Every option of every card the Points tab offers, as a pick, plus the values only a baseline uses.
const everyPick = () => [
  ...builtIn.assumedWalls.map((w) => ['aboveGroundWalls', { kind: 'rsiLevel', rsi: w.rsiLevel }]),
  ...[2.98, ...card('belowGradeWalls')].map((rsi) => ['belowGradeWalls', { rsi }]),
  ...[1.61, ...card('windowsDoors')].map((u) => ['windowsDoors', { u }]),
  ...[null, ...card('airTightness')].map((ach) => ['airtightness', { ach }]),
  ...card('hrv').map((sre) => ['ventilation', { sre }]),
  ['waterHeating', { type: 'electricTank' }],
  ...card('dhwElectric').map((v) => ['waterHeating', { type: `dhwElectric|${v}` }]),
  ...card('dhwGas').map((v) => ['waterHeating', { type: `dhwGas|${v}` }]),
]

describe('categoryItems', () => {
  it('every option of every card resolves to items on the measures list, with their units and quantities', () => {
    const wrong = []
    for (const [category, pick] of everyPick()) {
      const r = items(category, pick)
      if (r.status !== 'ok') { wrong.push(`${category} ${JSON.stringify(pick)}: ${r.status} ${r.reason}`); continue }
      if (r.items.length === 0 && !(category === 'airtightness' && pick.ach === null)) {
        wrong.push(`${category} ${JSON.stringify(pick)}: no items`)
      }
      for (const i of r.items) {
        if (reference[i.item.itemId] !== i.item.takeoffUnit) wrong.push(`${category} ${JSON.stringify(pick)}: ${i.item.itemId} ${i.item.takeoffUnit}`)
        if (!(i.quantity > 0) || typeof i.quantityUnit !== 'string') wrong.push(`${category} ${JSON.stringify(pick)}: quantity ${i.quantity}`)
        if (typeof i.slot !== 'string' || typeof i.description !== 'string') wrong.push(`${category} ${JSON.stringify(pick)}: slot or description`)
      }
    }
    expect(wrong).toEqual([])
  })

  it('an option no card offers is an error naming it', () => {
    expect(() => items('ventilation', { sre: 70 })).toThrow(/ventilation.*70/)
    expect(() => items('waterHeating', { type: 'oilTank' })).toThrow(/waterHeating.*oilTank/)
    expect(() => items('heatedVolume', {})).toThrow(/heatedVolume/)
  })

  describe('above-ground walls', () => {
    it('a built wall asks for one item per layer, per sq ft of opaque wall (M1)', () => {
      const wall = {
        wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt',
        cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '1"', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
      }
      const r = items('aboveGroundWalls', { kind: 'built', wall })
      expect(ids(r)).toEqual([
        'wall.cladding.vinyl_siding', 'wall.continuous_insulation.xps_iv_1in', 'wall.sheathing.waferboard_osb_7_16in',
        'wall.framing.stud_2x6_16oc', 'wall.cavity_insulation.r24_batt_2x6', 'wall.interior_finish.gypsum_1_2in',
      ])
      for (const i of r.items) {
        expect(i.item.takeoffUnit).toBe('per_sqft_wall')
        expect(i.item.context).toBeUndefined()
        expect(i.quantity).toBeCloseTo(2077.74, 6)
        expect(i.quantityUnit).toBe('sqft')
      }
    })

    it('a double stud wall asks for its plates, its row fills as cavity items and its gap fill as a continuous item', () => {
      const wall = {
        wallType: 'wood', assemblyType: 'doubleStud', studSpacing: '16"', outerStud: '2x4', innerStud: '2x4',
        plate: '2x10', doubleStudMaterial: 'Dense Pack Cellulose', sheathingId: 'osb_11', claddingId: 'vinyl_siding',
      }
      const r = items('aboveGroundWalls', { kind: 'built', wall })
      expect(ids(r)).toContain('wall.framing.double_stud_plates_2x10')
      const fills = r.items.filter((i) => ['cavityInsulation', 'gapFill'].includes(i.slot)).map((i) => i.item.itemId)
      expect(fills).toEqual([
        'wall.cavity_insulation.dense_pack_cellulose_r3_7_per_in',
        'wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in',
        'wall.cavity_insulation.dense_pack_cellulose_r3_7_per_in',
      ])
    })
  })

  describe('below-grade walls (spec 5.4, M6)', () => {
    const level = (rsi) => items('belowGradeWalls', { rsi })

    it('3.09 and 3.46 ask for identical items', () => {
      expect(level(3.09).items).toEqual(level(3.46).items)
    })

    it('3.46 is 1 in interior XPS and 3.90 is 1-1/2 in; 2.98 has no XPS', () => {
      expect(ids(level(3.46))).toContain('basement_wall.continuous_insulation.xps_iv_1in')
      expect(ids(level(3.9))).toContain('basement_wall.continuous_insulation.xps_iv_1_5in')
      expect(ids(level(2.98)).some((id) => id.includes('xps'))).toBe(false)
    })

    it('every level is 200 mm concrete, 2x6 studs at 24 in with R20 batt, and 1/2 in gypsum, per sq ft of below-grade wall', () => {
      for (const rsi of [2.98, 3.09, 3.46, 3.9]) {
        const r = level(rsi)
        expect(ids(r)).toEqual(expect.arrayContaining([
          'basement_wall.framing.concrete_8in', 'basement_wall.framing.stud_2x6_24oc',
          'basement_wall.cavity_insulation.r20_batt_2x6', 'basement_wall.interior_finish.gypsum_1_2in',
        ]))
        expect(ids(r).some((id) => id.includes('poly'))).toBe(false)
        for (const i of r.items) {
          expect(i.item.takeoffUnit).toBe('per_sqft_basement_wall')
          expect(i.item.context).toBeUndefined()
          expect(i.quantity).toBe(1008)
          expect(i.quantityUnit).toBe('sqft')
        }
      }
    })

    it('a slab or a crawl space, the mini-home included, has no below-grade wall', () => {
      expect(items('belowGradeWalls', { rsi: 3.9 }, { foundation: 'slab' }))
        .toEqual({ status: 'notApplicable', reason: 'No below-grade wall on a slab' })
      expect(items('belowGradeWalls', { rsi: 3.9 }, { foundation: 'crawlSpace' }))
        .toEqual({ status: 'notApplicable', reason: 'No below-grade wall on a vented crawl space' })
      const mini = { houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace' }
      expect(items('belowGradeWalls', { rsi: 2.98 }, mini))
        .toEqual({ status: 'notApplicable', reason: 'No below-grade wall on a vented crawl space' })
    })
  })

  describe('windows and doors (M5)', () => {
    it('U 1.22: triple vinyl windows per sq ft of window, and each door, with the list context', () => {
      const r = items('windowsDoors', { u: 1.22 })
      const [windows, doors] = r.items
      expect(windows.item).toEqual({
        itemId: 'window.window_unit.triple_vinyl', takeoffUnit: 'per_sqft_window',
        context: { glazing: 'triple', frame_material: 'vinyl', usi: 1.22 },
      })
      expect(windows.quantity).toBeCloseTo(402.26, 6)
      expect(doors.item).toEqual({ itemId: 'door.door_type.steel_polystyrene_core', takeoffUnit: 'per_opening', context: { usi: 1.22 } })
      expect(doors.quantity).toBe(2)
    })

    it('U 1.61 and 1.44 are double vinyl', () => {
      expect(items('windowsDoors', { u: 1.61 }).items[0].item.itemId).toBe('window.window_unit.double_vinyl')
      expect(items('windowsDoors', { u: 1.44 }).items[0].item.context).toEqual({ glazing: 'double', frame_material: 'vinyl', usi: 1.44 })
    })
  })

  describe('items costed once per house (M7)', () => {
    it('untested airtightness asks for nothing', () => {
      expect(items('airtightness', { ach: null })).toEqual({ status: 'ok', items: [] })
    })

    it('tested airtightness asks for air sealing at the picked ACH50 and a blower door test', () => {
      const r = items('airtightness', { ach: 1.5 })
      expect(r.items.map((i) => i.item)).toEqual([
        { itemId: 'air_tightness.air_sealing.air_seal_detailing', takeoffUnit: 'per_dwelling_unit', context: { ach50_target: 1.5 } },
        { itemId: 'air_tightness.testing.blower_door', takeoffUnit: 'per_dwelling_unit' },
      ])
      expect(r.items.map((i) => i.quantity)).toEqual([1, 1])
    })

    it('HRV 75% on the worked house: the 45 L/s size class, one per house', () => {
      const r = items('ventilation', { sre: 75 })
      expect(r.items).toHaveLength(1)
      expect(r.items[0].item).toEqual({
        itemId: 'ventilation.hrv.unit', takeoffUnit: 'per_dwelling_unit', context: { sensible_recovery_pct: 75, airflow_ls: 45 },
      })
      expect(r.items[0].quantity).toBe(1)
    })

    it('tankless condensing: no tank size, and four parts', () => {
      const r = items('waterHeating', { type: 'dhwGas|0.92' })
      expect(r.items[0].item).toEqual({
        itemId: 'domestic_hot_water.water_heater.propane_tankless_condensing', takeoffUnit: 'per_dwelling_unit', context: { uef: 0.92 },
      })
      expect(ids(r).slice(1)).toEqual([
        'domestic_hot_water.venting.fuel_fired', 'domestic_hot_water.drain.condensate',
        'domestic_hot_water.fuel_line.propane', 'domestic_hot_water.electrical.receptacle_120v',
      ])
      expect(r.items[1].item.context).toEqual({ configuration: 'tankless' })
      expect(r.items.every((i) => i.quantity === 1)).toBe(true)
    })

    it('each fuel-fired storage heater is propane, with the stored house tank size and storage venting', () => {
      for (const [uef, id] of [[0.79, 'propane_tank_commercial'], [0.83, 'propane_tank'], [0.85, 'propane_tank_commercial']]) {
        const r = items('waterHeating', { type: `dhwGas|${uef}` })
        expect(r.items[0].item.itemId).toBe(`domestic_hot_water.water_heater.${id}`)
        expect(r.items[0].item.context).toEqual({ uef, tank_size_gal: 50 })
        expect(r.items).toHaveLength(5)
        expect(r.items[1].item.context).toEqual({ configuration: 'storage' })
      }
    })

    it('electric tank: one part, a 240 V circuit', () => {
      const r = items('waterHeating', { type: 'electricTank' })
      expect(r.items.map((i) => i.item)).toEqual([
        { itemId: 'domestic_hot_water.water_heater.electric_tank', takeoffUnit: 'per_dwelling_unit', context: { tank_size_gal: 50 } },
        { itemId: 'domestic_hot_water.electrical.circuit_240v', takeoffUnit: 'per_dwelling_unit' },
      ])
    })

    it('heat pump water heater: a 240 V circuit and a condensate drain', () => {
      const r = items('waterHeating', { type: 'dhwElectric|2.35' })
      expect(r.items[0].item.context).toEqual({ ef: 2.35, tank_size_gal: 50 })
      expect(ids(r).slice(1)).toEqual(['domestic_hot_water.electrical.circuit_240v', 'domestic_hot_water.drain.condensate'])
    })
  })
})
