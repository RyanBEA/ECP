// Loads the cost layer's built-in values from data/cost/*.yaml and checks each file against a
// plain schema. Any unknown key, missing required key or wrong type throws an Error naming the
// file and the key. Files absent from `dir` are skipped (later tasks add their own).
import { existsSync, readFileSync } from 'fs'
import { load } from 'js-yaml'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
export const defaultCostDir = join(__dirname, '..', 'data', 'cost')

const WALL_TYPES = ['wood', 'steel', 'icf']

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isInteger = (v) => Number.isInteger(v)
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)
const isString = (v) => typeof v === 'string' && v.length > 0

// A schema is { key: type } where every key is required. Types: 'string' | 'integer' | 'number'.
const TYPE_CHECKS = { string: isString, integer: isInteger, number: isNumber }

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
}

const HOUSE_SCHEMA = {
  storeys: 'integer',
  footprintLengthFt: 'number',
  footprintWidthFt: 'number',
  storeyHeightFt: 'number',
  glazingFraction: 'number',
  rimJoistCount: 'integer',
  rimJoistHeightFt: 'number',
}

function validateSettings(file, data) {
  checkObject(file, '', data, SETTINGS_SCHEMA)
}

function validateHouseDefaults(file, data) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping of house type to details`)
  for (const [houseType, details] of Object.entries(data)) {
    checkObject(file, `${houseType}.`, details, HOUSE_SCHEMA)
  }
}

function validateLayerRules(file, data) {
  if (!isObject(data)) throw new Error(`${file}: must be a mapping of rule name to rule`)
  for (const [name, rule] of Object.entries(data)) {
    const where = `${name}.`
    if (!isObject(rule)) throw new Error(`${file}: ${name} must be a mapping`)
    for (const key of Object.keys(rule)) {
      if (!['adds', 'applies_to', 'when'].includes(key)) {
        throw new Error(`${file}: unknown key "${where}${key}"`)
      }
    }
    for (const key of ['adds', 'applies_to', 'when']) {
      if (!(key in rule)) throw new Error(`${file}: missing required key "${where}${key}"`)
    }
    if (!isString(rule.adds)) throw new Error(`${file}: key "${where}adds" must be a string`)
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
    }
  }
}

const FILES = [
  { prop: 'settings', file: 'settings.yaml', validate: validateSettings, required: true },
  { prop: 'houseDefaults', file: 'house-defaults.yaml', validate: validateHouseDefaults, required: true },
  { prop: 'layerRules', file: 'layer-rules.yaml', validate: validateLayerRules, required: true },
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
    validate(file, data)
    out[prop] = data
  }
  return out
}
