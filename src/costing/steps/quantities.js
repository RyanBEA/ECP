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
