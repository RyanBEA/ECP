// M1 Opaque wall area (docs/methodology/cost-layer.md): feet and square feet, nothing rounded.
// resolveHouseDetails fills the house details a builder left out from the built-in defaults.
const FIELDS = {
  storeys: { unit: 'storeys', ok: (v) => v > 0, rule: 'above 0' },
  footprintLengthFt: { unit: 'ft', ok: (v) => v > 0, rule: 'above 0' },
  footprintWidthFt: { unit: 'ft', ok: (v) => v > 0, rule: 'above 0' },
  storeyHeightFt: { unit: 'ft', ok: (v) => v > 0, rule: 'above 0' },
  glazingFraction: { unit: 'fraction', ok: (v) => v >= 0 && v < 1, rule: 'at least 0 and below 1' },
  rimJoistCount: { unit: 'count', ok: (v) => Number.isInteger(v) && v >= 0, rule: 'a whole number, 0 or more' },
  rimJoistHeightFt: { unit: 'ft', ok: (v) => v >= 0, rule: '0 or more' },
}

export function resolveHouseDetails(houseDetails, builtIn) {
  // Piece 1's worked house lives under `legacy` (removed with this entry's move, Task 8).
  const defaults = builtIn.houseDefaults.legacy ?? builtIn.houseDefaults
  const validTypes = Object.keys(defaults)
  if (houseDetails === null || typeof houseDetails !== 'object' || Array.isArray(houseDetails)) {
    throw new Error(`houseDetails is required and must be an object with a houseType; valid house types: ${validTypes.join(', ')}`)
  }
  const { houseType } = houseDetails
  if (!validTypes.includes(houseType)) {
    throw new Error(`houseType ${JSON.stringify(houseType)} is not one of: ${validTypes.join(', ')}`)
  }
  for (const key of Object.keys(houseDetails)) {
    if (key !== 'houseType' && !(key in FIELDS)) throw new Error(`unknown house detail ${key}`)
  }
  const out = { houseType: { value: houseType, unit: null, kind: 'user' } }
  for (const [field, { unit, ok, rule }] of Object.entries(FIELDS)) {
    const supplied = houseDetails[field] !== undefined
    const value = supplied ? houseDetails[field] : defaults[houseType][field]
    if (typeof value !== 'number' || !Number.isFinite(value) || !ok(value)) {
      throw new Error(`${field} must be a number ${rule}, got ${JSON.stringify(value)}`)
    }
    out[field] = supplied
      ? { value, unit, kind: 'user' }
      : { value, unit, kind: 'builtIn', from: builtIn.source('house-defaults', `${houseType}.${field}`) }
  }
  return out
}

export function opaqueWallArea(details) {
  const v = (field) => details[field].value
  const perimeterFt = 2 * (v('footprintLengthFt') + v('footprintWidthFt'))
  const storeyWallSqFt = perimeterFt * v('storeys') * v('storeyHeightFt')
  const rimJoistSqFt = perimeterFt * v('rimJoistCount') * v('rimJoistHeightFt')
  const openingsSqFt = storeyWallSqFt * v('glazingFraction')
  return { perimeterFt, storeyWallSqFt, rimJoistSqFt, openingsSqFt, opaqueWallSqFt: storeyWallSqFt + rimJoistSqFt - openingsSqFt }
}

const CU_M_PER_CU_FT = 0.0283168

// Exposed perimeter: the whole outline less the length shared with neighbours (M1, revised).
export function exposedPerimeterFt({ frontageFt, depthFt, partyWalls }) {
  return 2 * (frontageFt + depthFt) - partyWalls * depthFt
}

// M1 (revised), M5, M6 and M10 for a stored house: what storedHouse() returns, plus the built-in
// values (the area of a door). Feet and square feet, nothing rounded.
export function houseQuantities({ house, windowsFraction, foundation, rimJoistCount }, builtIn) {
  const perimeterFt = exposedPerimeterFt(house)
  const storeys = house.floorAreaSqFt / (house.frontageFt * house.depthFt)
  const storeyWallSqFt = perimeterFt * storeys * house.storeyHeightFt
  const rimJoistSqFt = perimeterFt * house.rimJoistHeightFt * rimJoistCount
  const openingsSqFt = storeyWallSqFt * windowsFraction
  const doorAreaSqFt = house.exteriorDoors * builtIn.houseDefaults.areaPerDoorSqFt
  const basement = foundation === 'basement'
  const cuFt = house.floorAreaSqFt * house.storeyHeightFt +
    (basement ? house.frontageFt * house.depthFt * house.basementWallHeightFt : 0)
  return {
    perimeterFt,
    storeyWallSqFt,
    rimJoistSqFt,
    openingsSqFt,
    opaqueWallSqFt: storeyWallSqFt + rimJoistSqFt - openingsSqFt,
    doorAreaSqFt,
    windowAreaSqFt: openingsSqFt - doorAreaSqFt,
    doors: house.exteriorDoors,
    belowGradeWallSqFt: basement ? perimeterFt * house.basementWallHeightFt : null,
    heatedVolumeM3: cuFt * CU_M_PER_CU_FT,
  }
}

// M7: the smallest HRV size class at or above the maximum airflow for the bedrooms.
export function hrvSizeClass(bedrooms, settings) {
  const max = settings.hrv_max_airflow_ls_by_bedrooms[bedrooms]
  if (max === undefined) {
    throw new Error(`no HRV airflow for bedrooms ${JSON.stringify(bedrooms)}; the table has: ${Object.keys(settings.hrv_max_airflow_ls_by_bedrooms).join(', ')}`)
  }
  const size = [...settings.hrv_size_classes_ls].sort((a, b) => a - b).find((c) => c >= max)
  if (size === undefined) throw new Error(`no HRV size class covers ${max} L/s`)
  return size
}
