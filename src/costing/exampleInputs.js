// The inputs of the record-gate examples (the same as the Cost tab screen tests use), for the costing tests:
// the worked house, a double stud (a per-inch fill), a slab, a crawl space with nothing picked, a mini-home with own prices.
const HOUSE = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const NONE = { aboveGroundWalls: null, belowGradeWalls: null, windowsDoors: null, airtightness: null, ventilation: null, waterHeating: null }

export const INPUTS = {
  worked: {
    houseDetails: HOUSE,
    designPicks: {
      aboveGroundWalls: { kind: 'built', wall: { wallType: 'wood', assemblyType: 'single', studSpacing: '16"', cavityMaterial: 'Fiberglass Batt', cavityType: '2x6 R24', contInsType: 'XPS', contInsThickness: '2"', sheathingId: 'osb_11', claddingId: 'vinyl_siding' } },
      belowGradeWalls: { rsi: 3.9 }, windowsDoors: { u: 1.22 }, airtightness: { ach: 1.5 }, ventilation: { sre: 75 }, waterHeating: { type: 'dhwGas|0.92' },
    },
    baselineId: 'typicalTier2',
    ownPrices: [],
  },
  // A double-stud wall: its loose fill is priced per inch of installed depth.
  doubleStud: {
    houseDetails: HOUSE,
    designPicks: {
      ...NONE,
      aboveGroundWalls: { kind: 'built', wall: { wallType: 'wood', assemblyType: 'doubleStud', studSpacing: '16"', outerStud: '2x4', innerStud: '2x4', plate: '2x10', doubleStudMaterial: 'Loose Fill Cellulose', sheathingId: 'osb_11', claddingId: 'vinyl_siding' } },
    },
    baselineId: 'typicalTier2',
    ownPrices: [],
  },
  slab: {
    houseDetails: { houseType: 'rowEnd', storeys: 1, sizeBand: 'atLeast2000', windowsBand: 'more', foundation: 'slab' },
    designPicks: { ...NONE, belowGradeWalls: { rsi: 3.9 }, windowsDoors: { u: 1.44 }, waterHeating: { type: 'dhwElectric|2.35' } },
    baselineId: 'codeMinimum',
    ownPrices: [],
  },
  zero: {
    houseDetails: { houseType: 'rowMiddle', storeys: 2, sizeBand: 'atLeast2000', windowsBand: 'fewer', foundation: 'crawlSpace' },
    designPicks: NONE,
    baselineId: 'codeMinimum',
    ownPrices: [],
  },
  mini: {
    houseDetails: { houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', windowsBand: 'fewer', foundation: 'crawlSpace' },
    designPicks: { ...NONE, aboveGroundWalls: { kind: 'rsiLevel', rsi: 3.96 }, windowsDoors: { u: 1.22 }, airtightness: { ach: 2.5 }, ventilation: { sre: 75 } },
    baselineId: 'typicalTier2',
    ownPrices: [
      { option: 'windowsDoors.1.22.windows', context: { glazing: 'triple', frame_material: 'vinyl', usi: 1.22 }, material: 38.5, labour: 9.25, unit: '$/sqft', typedOn: '2026-12-17' },
      { option: 'ventilation.75.hrv', context: { sensible_recovery_pct: 75, airflow_ls: 30 }, total: 4200, unit: '$/dwelling unit', typedOn: '2026-12-17' },
    ],
  },
}
