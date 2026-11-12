// Built-in values: the values and rules fixed inside the tool, read from the JSON that
// scripts/generateCost.js builds from data/cost/*.yaml (ADR 0004).
import settings from '../data/generated/cost/settings.json'
import houseDefaults from '../data/generated/cost/house-defaults.json'
import layerRules from '../data/generated/cost/layer-rules.json'

// The `from` of a Value that came from a built-in file, e.g. 'data/cost/settings.yaml#year'.
function source(file, key) {
  return `data/cost/${file}.yaml#${key}`
}

export default { settings, houseDefaults, layerRules, source }
