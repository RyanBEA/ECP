// Loads the cost layer's built-in values from data/cost/*.yaml and checks each file against a
// plain schema. Any unknown key, missing required key or wrong type throws an Error naming the
// file and the key. Files absent from `dir` are skipped (later tasks add their own).
// The taxonomy lookup and the water heater parts are also checked against the measures-list reference
// kept beside them: every target_id they name must be on it, with the same takeoff_unit.
import { existsSync, readFileSync } from 'fs'
import { load } from 'js-yaml'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { exposedPerimeterFt } from '../src/costing/steps/quantities.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const defaultCostDir = join(__dirname, '..', 'data', 'cost')
// The measures list of 2026-12-11 as { target_id: takeoff_unit }, relative to the cost directory.
export const REFERENCE_FILE = join('reference', 'ecp-measures-2026-12-11-ids.json')

const WALL_TYPES = ['wood', 'steel', 'icf']

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isInteger = (v) => Number.isInteger(v)
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)
const isString = (v) => typeof v === 'string' && v.length > 0

// A schema is { key: type } where every key is required. Types: 'string' | 'integer' | 'number'.
const TYPE_CHECKS = { string: isString, integer: isInteger, number: isNumber, boolean: (v) => typeof v === 'boolean', wall: isObject, mapping: isObject, list: Array.isArray }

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
  detail_rounding_unit_dollars: 'number',
  hrv_max_airflow_ls_by_bedrooms: 'mapping',
  hrv_size_classes_ls: 'list',
}

// Range checks, applied after the type check.
const checkRange = (file, key, value, ok, rule) => {
  if (!ok(value)) throw new Error(`${file}: key "${key}" must be ${rule}, got ${value}`)
}

function validateSettings(file, data) {
  checkObject(file, '', data, SETTINGS_SCHEMA)
  checkRange(file, 'rounding_unit_dollars', data.rounding_unit_dollars, (v) => v > 0, 'above 0')
  checkRange(file, 'detail_rounding_unit_dollars', data.detail_rounding_unit_dollars, (v) => v > 0 && v <= data.rounding_unit_dollars, 'above 0 and no more than rounding_unit_dollars')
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
  checkObject(file, '', data, {
    sizeThresholdSqFt: 'mapping', windowsFractions: 'mapping', areaPerDoorSqFt: 'number', houses: 'mapping',
  })
  checkObject(file, 'sizeThresholdSqFt.', data.sizeThresholdSqFt,
    Object.fromEntries(HOUSE_TYPES.map((t) => [t, 'number'])))
  checkObject(file, 'windowsFractions.', data.windowsFractions,
    Object.fromEntries(WINDOWS_BANDS.map((b) => [b, 'number'])))
  for (const [band, fraction] of Object.entries(data.windowsFractions)) {
    checkRange(file, `windowsFractions.${band}`, fraction, (v) => v >= 0 && v < 1, 'at least 0 and below 1')
  }
  checkRange(file, 'areaPerDoorSqFt', data.areaPerDoorSqFt, (v) => v > 0, 'above 0')
  const { fewer } = data.windowsFractions
  for (const [id, house] of Object.entries(data.houses)) {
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
    const doors = house.exteriorDoors * data.areaPerDoorSqFt
    if (!(openings > doors)) {
      throw new Error(`${file}: "${where.slice(0, -1)}" has door area ${doors} sq ft, not below its openings ${openings} sq ft at the fewer windows band`)
    }
  }
  for (const type of ['singleDetached', 'rowEnd', 'rowMiddle']) {
    for (const storeys of [1, 2]) {
      for (const band of ['under2000', 'atLeast2000']) {
        if (!(`${type}.${storeys}.${band}` in data.houses)) {
          throw new Error(`${file}: missing required key "houses.${type}.${storeys}.${band}"`)
        }
      }
    }
  }
  if (!('miniHome' in data.houses)) throw new Error(`${file}: missing required key "houses.miniHome"`)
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

// The measures-list reference, relative to the cost directory: { target_id: takeoff_unit }.
function readReference(file, dir) {
  const path = join(dir, REFERENCE_FILE)
  if (!existsSync(path)) throw new Error(`${file}: measures-list reference ${REFERENCE_FILE} not found in ${dir}`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

// The above-ground wall sections: one per kind of wall-builder option; each maps the option's key to a row.
const WALL_SECTIONS = [
  'framing', 'service_framing', 'cavity_insulation', 'fill', 'gap_fill', 'plates', 'continuous_insulation',
  'interior_layer', 'sheathing', 'cladding', 'icf_form', 'interior_finish', 'rule_layers',
]
// The categories whose options each ask for a list of items.
const ITEM_CATEGORIES = ['windowsDoors', 'airtightness', 'ventilation', 'waterHeating']
const LOOKUP_SECTIONS = ['aboveGroundWalls', 'belowGradeWalls', ...ITEM_CATEGORIES]
// The values an item may take from the stored house (M7).
const HOUSE_CONTEXT = ['airflow_ls', 'tank_size_gal']

// One row: the item, checked against the reference. `kind` is 'wall' (above ground), 'belowGrade' or 'item'.
function checkRow(file, where, row, reference, kind) {
  if (!isObject(row)) throw new Error(`${file}: "${where}" must be a mapping`)
  const allowed = {
    wall: ['target_id', 'takeoff_unit', 'match', 'per_inch'],
    belowGrade: ['target_id', 'takeoff_unit', 'match', 'description'],
    item: ['target_id', 'takeoff_unit', 'match', 'slot', 'description', 'context', 'house_context'],
  }[kind]
  for (const k of Object.keys(row)) {
    if (!allowed.includes(k)) throw new Error(`${file}: unknown key "${where}.${k}" (allowed: ${allowed.join(', ')})`)
  }
  for (const k of ['target_id', 'takeoff_unit', ...(kind === 'item' ? ['slot', 'description'] : []), ...(kind === 'belowGrade' ? ['description'] : [])]) {
    if (!isString(row[k])) throw new Error(`${file}: key "${where}.${k}" must be a string`)
  }
  if (!(row.target_id in reference)) {
    throw new Error(`${file}: "${where}" names ${row.target_id}, which is not on the measures list`)
  }
  if (reference[row.target_id] !== row.takeoff_unit) {
    throw new Error(`${file}: "${where}" gives ${row.target_id} the unit ${row.takeoff_unit}; the measures list gives ${reference[row.target_id]}`)
  }
  if (row.match !== 'exact') throw new Error(`${file}: key "${where}.match" must be exact (no stand-ins, Ryan 2026-12-11)`)
  if ('per_inch' in row && row.per_inch !== true) throw new Error(`${file}: key "${where}.per_inch" must be true when present`)
  if ('context' in row && !isObject(row.context)) throw new Error(`${file}: key "${where}.context" must be a mapping`)
  if ('house_context' in row) {
    if (!Array.isArray(row.house_context)) throw new Error(`${file}: key "${where}.house_context" must be a list`)
    for (const k of row.house_context) {
      if (!HOUSE_CONTEXT.includes(k)) {
        throw new Error(`${file}: "${where}.house_context" names ${k} (allowed: ${HOUSE_CONTEXT.join(', ')})`)
      }
    }
  }
}

// A mapping of option key to a list of item rows.
function checkItemLists(file, where, data, reference) {
  if (!isObject(data)) throw new Error(`${file}: ${where || 'the file'} must be a mapping of option to a list of items`)
  for (const [key, list] of Object.entries(data)) {
    const at = where ? `${where}.${key}` : key
    if (!Array.isArray(list)) throw new Error(`${file}: "${at}" must be a list of items`)
    list.forEach((row, i) => checkRow(file, `${at}[${i}]`, row, reference, 'item'))
    // An own price is filed under the option and the slot, so a slot names one row of its list.
    const slots = list.map((row) => row.slot)
    const twice = slots.find((slot, i) => slots.indexOf(slot) !== i)
    if (twice !== undefined) throw new Error(`${file}: slot "${twice}" appears twice in "${at}"`)
  }
}

function validateTaxonomyLookup(file, data, dir) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping of category to rows`)
  const reference = readReference(file, dir)
  for (const [category, rows] of Object.entries(data)) {
    if (!LOOKUP_SECTIONS.includes(category)) {
      throw new Error(`${file}: unknown section "${category}" (allowed: ${LOOKUP_SECTIONS.join(', ')})`)
    }
    if (!isObject(rows)) throw new Error(`${file}: ${category} must be a mapping`)
    if (category === 'aboveGroundWalls') {
      for (const [section, byKey] of Object.entries(rows)) {
        if (!WALL_SECTIONS.includes(section)) {
          throw new Error(`${file}: unknown section "aboveGroundWalls.${section}" (allowed: ${WALL_SECTIONS.join(', ')})`)
        }
        if (!isObject(byKey)) throw new Error(`${file}: aboveGroundWalls.${section} must be a mapping of option to row`)
        for (const [key, row] of Object.entries(byKey)) checkRow(file, `aboveGroundWalls.${section}.${key}`, row, reference, 'wall')
      }
    } else if (category === 'belowGradeWalls') {
      for (const [key, row] of Object.entries(rows)) checkRow(file, `belowGradeWalls.${key}`, row, reference, 'belowGrade')
    } else {
      checkItemLists(file, category, rows, reference)
    }
  }
}

// Every heater in the lookup's waterHeating section has its parts here, and nothing else does.
function validateWaterHeaterParts(file, data, dir, loaded) {
  checkItemLists(file, '', data, readReference(file, dir))
  const heaters = Object.keys(loaded.taxonomyLookup?.waterHeating ?? {})
  for (const key of Object.keys(data)) {
    if (!heaters.includes(key)) throw new Error(`${file}: "${key}" is not a heater in taxonomy-lookup.yaml (heaters: ${heaters.join(', ')})`)
  }
  for (const key of heaters) if (!(key in data)) throw new Error(`${file}: missing required key "${key}"`)
}

// Each RSI level's below-grade wall, as layers named by rows of the lookup's belowGradeWalls section.
function validateAssumedFoundations(file, data, dir, loaded) {
  if (!Array.isArray(data) || data.length === 0) throw new Error(`${file}: must be a non-empty list of rows`)
  const rows = loaded.taxonomyLookup?.belowGradeWalls ?? {}
  const seen = new Set()
  data.forEach((wall, i) => {
    checkObject(file, `[${i}].`, wall, { rsiLevel: 'number', layers: 'list' })
    if (seen.has(wall.rsiLevel)) throw new Error(`${file}: rsiLevel ${wall.rsiLevel} appears twice`)
    seen.add(wall.rsiLevel)
    if (wall.layers.length === 0) throw new Error(`${file}: [${i}].layers must not be empty`)
    wall.layers.forEach((layer, j) => {
      checkObject(file, `[${i}].layers[${j}].`, layer, { slot: 'string', key: 'string' })
      if (!(layer.key in rows)) {
        throw new Error(`${file}: [${i}].layers[${j}] names "${layer.key}", which is not in taxonomy-lookup.yaml belowGradeWalls`)
      }
    })
  })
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

// A baseline names a pick for each card; each must be one the cost layer can price: an assumed wall
// for the above-ground and below-grade walls, a row of the taxonomy lookup for the other cards.
const BASELINE_CARDS = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']

function validateBaselines(file, data, dir, loaded) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping of baseline to picks`)
  const levels = (loaded.assumedWalls ?? []).map((row) => row.rsiLevel)
  const foundationLevels = (loaded.assumedFoundations ?? []).map((row) => row.rsiLevel)
  const lookup = loaded.taxonomyLookup
  const needRow = (where, category, key) => {
    if (lookup && !Object.hasOwn(lookup[category], key)) {
      throw new Error(`${file}: "${where}" names ${JSON.stringify(key)}, which is not a ${category} option of taxonomy-lookup.yaml (${Object.keys(lookup[category]).join(', ')})`)
    }
  }
  for (const [baseline, cards] of Object.entries(data)) {
    if (!isObject(cards)) throw new Error(`${file}: ${baseline} must be a mapping`)
    for (const [card, pick] of Object.entries(cards)) {
      const where = `${baseline}.${card}`
      if (!BASELINE_CARDS.includes(card)) {
        throw new Error(`${file}: unknown key "${where}" (allowed: ${BASELINE_CARDS.join(', ')})`)
      }
      if (!isObject(pick)) throw new Error(`${file}: "${where}" must be a mapping`)
      switch (card) {
        case 'aboveGroundWalls':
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
          break
        case 'belowGradeWalls':
          checkObject(file, `${where}.`, pick, { rsi: 'number' })
          if (loaded.assumedFoundations && !foundationLevels.includes(pick.rsi)) {
            throw new Error(`${file}: "${where}" names rsi ${pick.rsi}, which has no assumed foundation wall (levels: ${foundationLevels.join(', ')})`)
          }
          break
        case 'windowsDoors':
          checkObject(file, `${where}.`, pick, { u: 'number' })
          needRow(where, 'windowsDoors', String(pick.u))
          break
        case 'airtightness':
          if (!Object.hasOwn(pick, 'ach') || Object.keys(pick).length !== 1) {
            throw new Error(`${file}: "${where}" must be { ach: <number or null> }`)
          }
          if (pick.ach !== null) {
            checkObject(file, `${where}.`, pick, { ach: 'number' })
            needRow(where, 'airtightness', String(pick.ach))
          } else needRow(where, 'airtightness', 'untested')
          break
        case 'ventilation': {
          const { onSlab, onCrawlSpace, miniHome, ...rest } = pick
          checkObject(file, `${where}.`, rest, { sre: 'number' })
          needRow(where, 'ventilation', String(pick.sre))
          for (const [key, value] of Object.entries({ onSlab, onCrawlSpace, miniHome })) {
            if (value === undefined) continue
            if (!isNumber(value)) throw new Error(`${file}: key "${where}.${key}" must be a number`)
            needRow(`${where}.${key}`, 'ventilation', String(value))
          }
          break
        }
        case 'waterHeating':
          checkObject(file, `${where}.`, pick, { type: 'string' })
          needRow(where, 'waterHeating', pick.type)
          break
      }
    }
  }
}

const QUANTITY_WORD_KEYS = ['one', 'other', 'text']
const TAKEOFF_UNITS = ['per_sqft_wall', 'per_sqft_basement_wall', 'per_sqft_window', 'per_opening', 'per_dwelling_unit']

function validateDisplayWords(file, data) {
  checkObject(file, '', data, {
    quantity_words: 'mapping', sign_words: 'mapping', not_costed_words: 'mapping', nothing_priced_words: 'string',
    baseline_names: 'mapping', category_names: 'mapping', split_words: 'mapping', not_costed_reasons: 'mapping', pick_words: 'mapping', foundation_words: 'mapping', house_words: 'mapping', short_words: 'mapping', summary_words: 'mapping', same_words: 'mapping', row_words: 'mapping', not_finished_note: 'string', own_price_words: 'mapping',
  })
  checkObject(file, 'category_names.', data.category_names, Object.fromEntries(['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating', 'heatedVolume'].map((c) => [c, 'string'])))
  checkObject(file, 'not_costed_words.', data.not_costed_words, { heatedVolume: 'string' })
  checkObject(file, 'sign_words.', data.sign_words, { more: 'string', less: 'string', same: 'string' })
  checkObject(file, 'quantity_words.', data.quantity_words, Object.fromEntries(TAKEOFF_UNITS.map((u) => [u, 'mapping'])))
  for (const [unit, words] of Object.entries(data.quantity_words)) {
    for (const key of Object.keys(words)) {
      if (!QUANTITY_WORD_KEYS.includes(key)) throw new Error(`${file}: unknown key "quantity_words.${unit}.${key}"`)
      if (!isString(words[key])) throw new Error(`${file}: key "quantity_words.${unit}.${key}" must be a string`)
    }
    if (!('text' in words) && !('other' in words)) throw new Error(`${file}: key "quantity_words.${unit}" needs "other" or "text"`)
  }
}

// The {placeholders} each template in display-words.yaml may and must have: exactly the ones the code
// fills (src/costing/steps/pickWords.js, src/costing/words.js). Any other string has none.
const TEMPLATE_PLACEHOLDERS = {
  'pick_words.belowGradeWalls': ['rsi'],
  'pick_words.windowsDoors': ['u'],
  'pick_words.costedAs': ['pick', 'wall'],
  'pick_words.airtightness': ['ach'],
  'pick_words.ventilation': ['sre'],
  'pick_words.ventilationByFoundation': ['sre', 'variants'],
  'pick_words.ventilationVariant': ['sre', 'foundations'],
  'pick_words.belowGradeByFoundation': ['description'],
  'pick_words.ventilationExceptMiniHome': ['sre', 'variants'],
  'pick_words.waterHeating.dhwElectric': ['value'],
  'pick_words.waterHeating.dhwGas': ['value'],
  'pick_words.wall.rsiLevel': ['rsi'],
  'pick_words.wall.cavity': ['cavityType', 'cavityMaterial'],
  'pick_words.wall.doubleStudFill': ['doubleStudMaterial'],
  'pick_words.wall.continuous': ['contInsThickness', 'contInsType'],
  'pick_words.wall.icfForm': ['icfFormThickness'],
  'house_words.storeys.other': ['n'],
  'short_words.windowsDoors': ['u'],
  'short_words.ventilation': ['sre'],
  'short_words.ventilationBaseline': ['sre'],
  'short_words.wall.cavity': ['cavityType', 'cavityMaterial'],
  'short_words.wall.sameWith': ['part'],
  'short_words.wall.sameWithout': ['part'],
  'summary_words.compared_with': ['baseline'],
  'row_words.between': ['from', 'to'],
  'same_words.layers': ['n'],
  'same_words.parts': ['n'],
  'same_words.layersOne': ['n'],
  'same_words.partsOne': ['n'],
  not_finished_note: ['baseline'],
}

function checkPlaceholders(file, where, value, data) {
  if (typeof value === 'string') {
    const found = [...new Set([...value.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]))].sort()
    const wanted = [...(TEMPLATE_PLACEHOLDERS[where] ?? [])].sort()
    if (found.join() !== wanted.join()) {
      throw new Error(`${file}: key "${where}" must have the placeholders {${wanted.join('}, {')}}, has {${found.join('}, {')}}`)
    }
  } else if (isObject(value)) {
    for (const [key, v] of Object.entries(value)) checkPlaceholders(file, `${where}.${key}`, v, data)
  }
}

function validateDisplayWordsMore(file, data) {
  checkObject(file, 'split_words.', data.split_words, { noPair: 'string' })
  checkObject(file, 'not_costed_reasons.', data.not_costed_reasons, { wallNotFinished: 'string', noPrice: 'string' })
  checkObject(file, 'baseline_names.', data.baseline_names, { codeMinimum: 'string', typicalTier2: 'string' })
  checkObject(file, 'foundation_words.', data.foundation_words, { basement: 'string', crawlSpace: 'string', slab: 'string' })
  const p = data.pick_words
  checkObject(file, 'pick_words.', p, {
    belowGradeWalls: 'string', windowsDoors: 'string', airtightness: 'string', airtightnessUntested: 'string', costedAs: 'string', costedWall: 'mapping',
    ventilation: 'string', ventilationByFoundation: 'string', ventilationVariant: 'string', ventilationVariantJoin: 'string', ventilationExceptMiniHome: 'string', miniHomeName: 'string',
    foundationJoin: 'string', belowGradeByFoundation: 'string', noBelowGrade: 'mapping', waterHeating: 'mapping', wall: 'mapping',
  })
  checkObject(file, 'pick_words.noBelowGrade.', p.noBelowGrade, { slab: 'string', crawlSpace: 'string' })
  checkObject(file, 'pick_words.costedWall.', p.costedWall, { wood_single: 'string', wood_doubleStud: 'string', steel: 'string', icf: 'string' })
  checkObject(file, 'pick_words.waterHeating.', p.waterHeating, { electricTank: 'string', dhwElectric: 'string', dhwGas: 'string' })
  checkObject(file, 'pick_words.wall.', p.wall, {
    rsiLevel: 'string', wood_single: 'string', wood_doubleStud: 'string', steel: 'string', icf: 'string', cavity: 'string',
    doubleStudFill: 'string', continuous: 'string', icfForm: 'string', service: 'string', join: 'string',
  })
  const h = data.house_words
  checkObject(file, 'house_words.', h, { separator: 'string', house_type: 'mapping', storeys: 'mapping', size_band: 'mapping', windows_band: 'mapping' })
  checkObject(file, 'house_words.house_type.', h.house_type, { singleDetached: 'string', rowEnd: 'string', rowMiddle: 'string', miniHome: 'string' })
  checkObject(file, 'house_words.storeys.', h.storeys, { one: 'string', other: 'string' })
  checkObject(file, 'house_words.size_band.', h.size_band, { under2000: 'string', atLeast2000: 'string' })
  checkObject(file, 'house_words.windows_band.', h.windows_band, { fewer: 'string', typical: 'string', more: 'string' })
  checkObject(file, 'short_words.', data.short_words, { windowsDoors: 'string', ventilation: 'string', ventilationBaseline: 'string', wall: 'mapping' })
  checkObject(file, 'short_words.wall.', data.short_words.wall, {
    inch: 'string', cavityJoin: 'string', join: 'string', sameWith: 'string', sameWithout: 'string', cavity: 'string',
    cavity_materials: 'mapping', continuous_materials: 'mapping', sheathing: 'mapping', cladding: 'mapping',
  })
  const sw = data.summary_words
  checkObject(file, 'summary_words.', sw, {
    separator: 'string', house_type: 'mapping', storeys: 'mapping', size_band: 'mapping', windows_band: 'mapping', foundation: 'mapping', heat_pump: 'mapping', compared_with: 'string',
  })
  checkObject(file, 'summary_words.house_type.', sw.house_type, { singleDetached: 'string', rowEnd: 'string', rowMiddle: 'string', miniHome: 'string' })
  checkObject(file, 'summary_words.storeys.', sw.storeys, { one: 'string', two: 'string' })
  checkObject(file, 'summary_words.size_band.', sw.size_band, { under2000: 'string', atLeast2000: 'string' })
  checkObject(file, 'summary_words.windows_band.', sw.windows_band, { fewer: 'string', typical: 'string', more: 'string' })
  checkObject(file, 'summary_words.foundation.', sw.foundation, { basement: 'string', crawlSpace: 'string', slab: 'string' })
  checkObject(file, 'summary_words.heat_pump.', sw.heat_pump, { withHeatPump: 'string', noHeatPump: 'string' })
  checkObject(file, 'same_words.', data.same_words, { layers: 'string', layersOne: 'string', parts: 'string', partsOne: 'string' })
  checkObject(file, 'row_words.', data.row_words, { between: 'string', none: 'string', layer_names: 'mapping' })
  for (const [slot, layer] of Object.entries(data.row_words.layer_names)) {
    checkObject(file, `row_words.layer_names.${slot}.`, layer, { name: 'string', compact: 'boolean' })
  }
  checkObject(file, 'own_price_words.', data.own_price_words, { needsBoth: 'string', wrongUnit: 'string' })
  checkPlaceholders(file, 'not_finished_note', data.not_finished_note, data)
  for (const section of ['baseline_names', 'split_words', 'not_costed_reasons', 'pick_words', 'foundation_words', 'house_words', 'short_words', 'summary_words', 'same_words', 'row_words', 'own_price_words']) {
    for (const [key, v] of Object.entries(data[section])) checkPlaceholders(file, `${section}.${key}`, v, data)
  }
}

const FILES = [
  { prop: 'settings', file: 'settings.yaml', validate: validateSettings, required: true },
  { prop: 'houseDefaults', file: 'house-defaults.yaml', validate: validateHouseDefaults, required: true },
  { prop: 'layerRules', file: 'layer-rules.yaml', validate: validateLayerRules, required: true },
  { prop: 'assumedWalls', file: 'assumed-walls.yaml', validate: validateAssumedWalls, required: true },
  { prop: 'taxonomyLookup', file: 'taxonomy-lookup.yaml', validate: validateTaxonomyLookup, required: true },
  { prop: 'waterHeaterParts', file: 'water-heater-parts.yaml', validate: validateWaterHeaterParts, required: true },
  { prop: 'assumedFoundations', file: 'assumed-foundations.yaml', validate: validateAssumedFoundations, required: true },
  { prop: 'baselines', file: 'baselines.yaml', validate: validateBaselines, required: true },
  { prop: 'displayWords', file: 'display-words.yaml', validate: (file, data) => { validateDisplayWords(file, data); validateDisplayWordsMore(file, data) }, required: true },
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
    validate(file, data, dir, out)
    out[prop] = data
  }
  if (out.taxonomyLookup) out.taxonomyIds = Object.keys(readReference('taxonomy-lookup.yaml', dir)).sort()
  return out
}
