// Loads the cost layer's built-in values from data/cost/*.yaml and checks each file against a
// plain schema. Any unknown key, missing required key or wrong type throws an Error naming the
// file and the key. Files absent from `dir` are skipped (later tasks add their own).
// The taxonomy lookup is also checked against the taxonomy snapshot kept beside it: every
// target_id it names must be in the snapshot.
import { existsSync, readFileSync } from 'fs'
import { load } from 'js-yaml'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { exposedPerimeterFt } from '../src/costing/steps/quantities.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const defaultCostDir = join(__dirname, '..', 'data', 'cost')
// The taxonomy snapshot, relative to the cost directory.
export const SNAPSHOT_FILE = join('reference', 'taxonomy-snapshot-2026-10-15.csv')
const SNAPSHOT_COLUMNS = [
  'record_type', 'component_id', 'layer_id', 'layer_option_count', 'slug',
  'target_id', 'label', 'pricing_model', 'display',
]

const WALL_TYPES = ['wood', 'steel', 'icf']

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isInteger = (v) => Number.isInteger(v)
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)
const isString = (v) => typeof v === 'string' && v.length > 0

// A schema is { key: type } where every key is required. Types: 'string' | 'integer' | 'number'.
const TYPE_CHECKS = { string: isString, integer: isInteger, number: isNumber, wall: isObject, mapping: isObject, list: Array.isArray }

function checkObject(file, where, value, schema) {
  if (!isObject(value)) throw new Error(`${file}: ${where} must be a mapping`)
  for (const key of Object.keys(value)) {
    if (!(key in schema)) throw new Error(`${file}: unknown key "${where}${key}"`)
  }
  for (const [key, type] of Object.entries(schema)) {
    if (!(key in value)) throw new Error(`${file}: missing required key "${where}${key}"`)
    if (!TYPE_CHECKS[type](value[key])) {
      throw new Error(`${file}: key "${where}${key}" must be a ${type}`)
    }
  }
}

const SETTINGS_SCHEMA = {
  region: 'string',
  year: 'integer',
  construction_context: 'string',
  wall_takeoff_unit: 'string',
  rounding_unit_dollars: 'number',
  hrv_max_airflow_ls_by_bedrooms: 'mapping',
  hrv_size_classes_ls: 'list',
}

const HOUSE_SCHEMA = {
  storeys: 'number',
  footprintLengthFt: 'number',
  footprintWidthFt: 'number',
  storeyHeightFt: 'number',
  glazingFraction: 'number',
  rimJoistCount: 'integer',
  rimJoistHeightFt: 'number',
}

// Range checks, applied after the type check. The house ranges match resolveHouseDetails in
// src/costing/steps/quantities.js, so a default the loader accepts is one costHouse accepts.
const checkRange = (file, key, value, ok, rule) => {
  if (!ok(value)) throw new Error(`${file}: key "${key}" must be ${rule}, got ${value}`)
}

const HOUSE_RANGES = {
  storeys: [(v) => v > 0, 'above 0'],
  footprintLengthFt: [(v) => v > 0, 'above 0'],
  footprintWidthFt: [(v) => v > 0, 'above 0'],
  storeyHeightFt: [(v) => v > 0, 'above 0'],
  glazingFraction: [(v) => v >= 0 && v < 1, 'at least 0 and below 1'],
  rimJoistCount: [(v) => v >= 0 && Number.isInteger(v), 'a whole number, 0 or more'],
  rimJoistHeightFt: [(v) => v >= 0, '0 or more'],
}

function validateSettings(file, data) {
  checkObject(file, '', data, SETTINGS_SCHEMA)
  checkRange(file, 'rounding_unit_dollars', data.rounding_unit_dollars, (v) => v > 0, 'above 0')
  const table = data.hrv_max_airflow_ls_by_bedrooms
  for (const [k, v] of Object.entries(table)) {
    checkRange(file, `hrv_max_airflow_ls_by_bedrooms.${k}`, Number(k), (n) => Number.isInteger(n) && n > 0, 'a whole number above 0')
    checkRange(file, `hrv_max_airflow_ls_by_bedrooms.${k}`, v, (n) => isNumber(n) && n > 0, 'above 0')
  }
  const classes = data.hrv_size_classes_ls
  if (classes.length === 0 || !classes.every((c) => isNumber(c) && c > 0)) {
    throw new Error(`${file}: key "hrv_size_classes_ls" must be a list of numbers above 0`)
  }
  const biggest = Math.max(...classes)
  for (const [k, v] of Object.entries(table)) {
    if (v > biggest) throw new Error(`${file}: key "hrv_max_airflow_ls_by_bedrooms.${k}" is ${v}, above the largest size class ${biggest}`)
  }
}

const STORED_HOUSE_SCHEMA = {
  id: 'string',
  frontageFt: 'number',
  depthFt: 'number',
  storeyHeightFt: 'number',
  rimJoistHeightFt: 'number',
  basementWallHeightFt: 'number',
  partyWalls: 'integer',
  exteriorDoors: 'integer',
  bedrooms: 'integer',
  tankSizeGal: 'number',
  floorAreaSqFt: 'number',
}
const HOUSE_TYPES = ['singleDetached', 'rowEnd', 'rowMiddle']
const WINDOWS_BANDS = ['fewer', 'typical', 'more']

// A stored house's storeys come from its id: "<houseType>.<storeys>.<sizeBand>" or "miniHome".
function storedHouseStoreys(file, id) {
  if (id === 'miniHome') return 1
  const m = /^(singleDetached|rowEnd|rowMiddle)\.([12])\.(under2000|atLeast2000)$/.exec(id)
  if (!m) throw new Error(`${file}: stored house "${id}" is not <houseType>.<storeys>.<sizeBand> or miniHome`)
  return Number(m[2])
}

function validateHouseDefaults(file, data) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping`)
  const { legacy, ...current } = data
  checkObject(file, '', current, {
    sizeThresholdSqFt: 'mapping', windowsFractions: 'mapping', areaPerDoorSqFt: 'number', houses: 'mapping',
  })
  checkObject(file, 'sizeThresholdSqFt.', current.sizeThresholdSqFt,
    Object.fromEntries(HOUSE_TYPES.map((t) => [t, 'number'])))
  checkObject(file, 'windowsFractions.', current.windowsFractions,
    Object.fromEntries(WINDOWS_BANDS.map((b) => [b, 'number'])))
  for (const [band, fraction] of Object.entries(current.windowsFractions)) {
    checkRange(file, `windowsFractions.${band}`, fraction, (v) => v >= 0 && v < 1, 'at least 0 and below 1')
  }
  checkRange(file, 'areaPerDoorSqFt', current.areaPerDoorSqFt, (v) => v > 0, 'above 0')
  const { fewer } = current.windowsFractions
  for (const [id, house] of Object.entries(current.houses)) {
    const where = `houses.${id}.`
    checkObject(file, where, house, STORED_HOUSE_SCHEMA)
    if (house.id !== id) throw new Error(`${file}: key "${where}id" must be "${id}"`)
    const storeys = storedHouseStoreys(file, id)
    for (const key of ['frontageFt', 'depthFt', 'storeyHeightFt', 'basementWallHeightFt', 'tankSizeGal', 'floorAreaSqFt']) {
      checkRange(file, `${where}${key}`, house[key], (v) => v > 0, 'above 0')
    }
    checkRange(file, `${where}rimJoistHeightFt`, house.rimJoistHeightFt, (v) => v >= 0, '0 or more')
    checkRange(file, `${where}partyWalls`, house.partyWalls, (v) => v >= 0 && v <= 2, '0, 1 or 2')
    checkRange(file, `${where}exteriorDoors`, house.exteriorDoors, (v) => v >= 0, '0 or more')
    checkRange(file, `${where}bedrooms`, house.bedrooms, (v) => v >= 1 && v <= 5, 'from 1 to 5')
    const product = house.frontageFt * house.depthFt * storeys
    if (house.floorAreaSqFt !== product) {
      throw new Error(`${file}: key "${where}floorAreaSqFt" is ${house.floorAreaSqFt} but frontageFt x depthFt x storeys is ${product}`)
    }
    const perimeter = exposedPerimeterFt(house)
    const openings = perimeter * storeys * house.storeyHeightFt * fewer
    const doors = house.exteriorDoors * current.areaPerDoorSqFt
    if (!(openings > doors)) {
      throw new Error(`${file}: "${where.slice(0, -1)}" has door area ${doors} sq ft, not below its openings ${openings} sq ft at the fewer windows band`)
    }
  }
  for (const type of ['singleDetached', 'rowEnd', 'rowMiddle']) {
    for (const storeys of [1, 2]) {
      for (const band of ['under2000', 'atLeast2000']) {
        if (!(`${type}.${storeys}.${band}` in current.houses)) {
          throw new Error(`${file}: missing required key "houses.${type}.${storeys}.${band}"`)
        }
      }
    }
  }
  if (!('miniHome' in current.houses)) throw new Error(`${file}: missing required key "houses.miniHome"`)
  // Piece 1's worked house, read only by resolveHouseDetails (removed in Task 8).
  if (!isObject(legacy)) throw new Error(`${file}: missing required key "legacy"`)
  for (const [houseType, details] of Object.entries(legacy)) {
    checkObject(file, `legacy.${houseType}.`, details, HOUSE_SCHEMA)
    for (const [key, [ok, rule]] of Object.entries(HOUSE_RANGES)) {
      checkRange(file, `legacy.${houseType}.${key}`, details[key], ok, rule)
    }
  }
}

// The layer slots a rule may add. Adding one here means teaching wallToLayers where it goes.
const RULE_SLOTS = ['strapping']

function validateLayerRules(file, data) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping of rule name to rule`)
  for (const [name, rule] of Object.entries(data)) {
    const where = `${name}.`
    if (!isObject(rule)) throw new Error(`${file}: ${name} must be a mapping`)
    for (const key of Object.keys(rule)) {
      if (!['adds', 'description', 'applies_to', 'when'].includes(key)) {
        throw new Error(`${file}: unknown key "${where}${key}"`)
      }
    }
    for (const key of ['adds', 'description', 'applies_to', 'when']) {
      if (!(key in rule)) throw new Error(`${file}: missing required key "${where}${key}"`)
    }
    if (!isString(rule.adds)) throw new Error(`${file}: key "${where}adds" must be a string`)
    if (!RULE_SLOTS.includes(rule.adds)) {
      throw new Error(`${file}: key "${where}adds" is "${rule.adds}" (allowed: ${RULE_SLOTS.join(', ')})`)
    }
    if (!isString(rule.description)) throw new Error(`${file}: key "${where}description" must be a string`)
    if (!Array.isArray(rule.applies_to) || rule.applies_to.length === 0) {
      throw new Error(`${file}: key "${where}applies_to" must be a non-empty list`)
    }
    for (const wallType of rule.applies_to) {
      if (!WALL_TYPES.includes(wallType)) {
        throw new Error(
          `${file}: key "${where}applies_to" names unknown wall type "${wallType}" (allowed: ${WALL_TYPES.join(', ')})`,
        )
      }
    }
    if (rule.when !== 'always') {
      checkObject(file, `${where}when.`, rule.when, { exterior_continuous_insulation_in_at_least: 'number' })
      checkRange(file, `${where}when.exterior_continuous_insulation_in_at_least`,
        rule.when.exterior_continuous_insulation_in_at_least, (v) => v >= 0, '0 or more')
    }
  }
}

// Splits CSV text into rows of fields: double-quoted fields may hold commas, line breaks and
// doubled quotes; rows end in LF or CRLF.
function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(field); field = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field); rows.push(row); row = []; field = ''
    } else field += ch
  }
  if (field !== '' || row.length > 0) { row.push(field); rows.push(row) }
  return rows
}

// Reads the taxonomy snapshot CSV at `path` into one object per option row, keyed by column.
export function readTaxonomySnapshot(path) {
  const [header, ...rows] = parseCsv(readFileSync(path, 'utf8'))
  if (header.join(',') !== SNAPSHOT_COLUMNS.join(',')) {
    throw new Error(`${path}: expected the columns ${SNAPSHOT_COLUMNS.join(',')}`)
  }
  return rows.map((fields, i) => {
    if (fields.length !== header.length) {
      throw new Error(`${path}: row ${i + 2} has ${fields.length} fields, expected ${header.length}`)
    }
    return Object.fromEntries(header.map((column, j) => [column, fields[j]]))
  })
}

function readTaxonomyIds(file, dir) {
  const path = join(dir, SNAPSHOT_FILE)
  if (!existsSync(path)) throw new Error(`${file}: taxonomy snapshot ${SNAPSHOT_FILE} not found in ${dir}`)
  return readTaxonomySnapshot(path).map((row) => row.target_id).sort()
}

// One section per kind of wall-builder option; each maps the option's key to a row.
const LOOKUP_SECTIONS = [
  'framing', 'service_framing', 'cavity_insulation', 'fill', 'continuous_insulation',
  'interior_layer', 'sheathing', 'cladding', 'icf_form', 'interior_finish', 'rule_layers',
]
const LOOKUP_ROW_KEYS = ['target_id', 'match', 'stands_in_for', 'per_inch']

function validateTaxonomyLookup(file, data, dir) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping of section to rows`)
  const ids = new Set(readTaxonomyIds(file, dir))
  for (const [section, rows] of Object.entries(data)) {
    if (!LOOKUP_SECTIONS.includes(section)) {
      throw new Error(`${file}: unknown section "${section}" (allowed: ${LOOKUP_SECTIONS.join(', ')})`)
    }
    if (!isObject(rows)) throw new Error(`${file}: ${section} must be a mapping of option to row`)
    for (const [key, row] of Object.entries(rows)) {
      const where = `${section}.${key}`
      if (!isObject(row)) throw new Error(`${file}: "${where}" must be a mapping`)
      for (const k of Object.keys(row)) {
        if (!LOOKUP_ROW_KEYS.includes(k)) throw new Error(`${file}: unknown key "${where}.${k}"`)
      }
      if (!isString(row.target_id)) throw new Error(`${file}: key "${where}.target_id" must be a string`)
      if (!ids.has(row.target_id)) {
        throw new Error(`${file}: "${where}" names ${row.target_id}, which is not in the taxonomy snapshot`)
      }
      if (row.match === 'nearest') {
        if (!isString(row.stands_in_for)) {
          throw new Error(`${file}: "${where}" is a nearest match and needs a stands_in_for`)
        }
      } else if (row.match === 'exact') {
        if ('stands_in_for' in row) {
          throw new Error(`${file}: "${where}" is an exact match and must not have a stands_in_for`)
        }
      } else {
        throw new Error(`${file}: key "${where}.match" must be exact or nearest`)
      }
      if ('per_inch' in row && row.per_inch !== true) {
        throw new Error(`${file}: key "${where}.per_inch" must be true when present`)
      }
    }
  }
}

const WALL_SCHEMA = {
  wallType: 'string',
  assemblyType: 'string',
  studSpacing: 'string',
  cavityMaterial: 'string',
  cavityType: 'string',
  sheathingId: 'string',
  claddingId: 'string',
}
const WALL_OPTIONAL = ['contInsType', 'contInsThickness']

// A wall-builder selection object: the required keys, and continuous insulation as a pair or not at all.
function validateWall(file, where, wall) {
  if (!isObject(wall)) throw new Error(`${file}: ${where} must be a mapping`)
  const { contInsType, contInsThickness, ...required } = wall
  checkObject(file, where, required, WALL_SCHEMA)
  for (const key of WALL_OPTIONAL) {
    if (key in wall && !isString(wall[key])) throw new Error(`${file}: key "${where}${key}" must be a string`)
  }
  if ((contInsType === undefined) !== (contInsThickness === undefined)) {
    throw new Error(`${file}: "${where}" needs both contInsType and contInsThickness, or neither`)
  }
}

function validateAssumedWalls(file, data) {
  if (!Array.isArray(data) || data.length === 0) throw new Error(`${file}: must be a non-empty list of rows`)
  const seen = new Set()
  data.forEach((row, i) => {
    const where = `[${i}].`
    checkObject(file, where, row, { rsiLevel: 'number', wall: 'wall' })
    if (seen.has(row.rsiLevel)) throw new Error(`${file}: rsiLevel ${row.rsiLevel} appears twice`)
    seen.add(row.rsiLevel)
    validateWall(file, `${where}wall.`, row.wall)
  })
}

// `assumed` is the list of assumed walls already loaded; a baseline may name only their levels.
function validateBaselines(file, data, dir, assumed = []) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping of baseline to picks`)
  const levels = assumed.map((row) => row.rsiLevel)
  for (const [baseline, cards] of Object.entries(data)) {
    if (!isObject(cards)) throw new Error(`${file}: ${baseline} must be a mapping`)
    for (const [card, pick] of Object.entries(cards)) {
      const where = `${baseline}.${card}`
      if (card !== 'aboveGroundWalls') {
        throw new Error(`${file}: unknown key "${where}" (allowed: aboveGroundWalls)`)
      }
      if (!isObject(pick)) throw new Error(`${file}: "${where}" must be a mapping`)
      if (pick.kind === 'rsiLevel') {
        checkObject(file, `${where}.`, pick, { kind: 'string', rsi: 'number' })
        if (!levels.includes(pick.rsi)) {
          throw new Error(`${file}: "${where}" names rsi ${pick.rsi}, which has no assumed wall (levels: ${levels.join(', ')})`)
        }
      } else if (pick.kind === 'built') {
        checkObject(file, `${where}.`, pick, { kind: 'string', wall: 'wall' })
        validateWall(file, `${where}.wall.`, pick.wall)
      } else {
        throw new Error(`${file}: key "${where}.kind" must be rsiLevel or built`)
      }
    }
  }
}

const FILES = [
  { prop: 'settings', file: 'settings.yaml', validate: validateSettings, required: true },
  { prop: 'houseDefaults', file: 'house-defaults.yaml', validate: validateHouseDefaults, required: true },
  { prop: 'layerRules', file: 'layer-rules.yaml', validate: validateLayerRules, required: true },
  { prop: 'assumedWalls', file: 'assumed-walls.yaml', validate: validateAssumedWalls, required: true },
  { prop: 'baselines', file: 'baselines.yaml', validate: validateBaselines, required: true },
  { prop: 'taxonomyLookup', file: 'taxonomy-lookup.yaml', validate: validateTaxonomyLookup, required: true },
]

export function loadCost(dir = defaultCostDir) {
  const out = {}
  const isDefault = dir === defaultCostDir
  for (const { prop, file, validate, required } of FILES) {
    const path = join(dir, file)
    if (!existsSync(path)) {
      if (isDefault && required) throw new Error(`${file}: file not found in ${dir}`)
      continue
    }
    const data = load(readFileSync(path, 'utf8'))
    validate(file, data, dir, out.assumedWalls)
    out[prop] = data
  }
  if (out.taxonomyLookup) out.taxonomyIds = readTaxonomyIds('taxonomy-lookup.yaml', dir)
  return out
}
