// M1, M5, M6, M7 and M10 for a stored house (docs/methodology/cost-layer.md): feet and square feet, nothing rounded.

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
