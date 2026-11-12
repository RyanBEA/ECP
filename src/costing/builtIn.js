// Built-in values: the values and rules fixed inside the tool, read from the JSON that
// scripts/generateCost.js builds from data/cost/*.yaml (ADR 0004).
import settings from '../data/generated/cost/settings.json'
import houseDefaults from '../data/generated/cost/house-defaults.json'
import layerRules from '../data/generated/cost/layer-rules.json'
import assumedWalls from '../data/generated/cost/assumed-walls.json'
import baselines from '../data/generated/cost/baselines.json'
import taxonomyLookup from '../data/generated/cost/taxonomy-lookup.json'
import taxonomyIds from '../data/generated/cost/taxonomy-ids.json'

// The `from` of a Value that came from a built-in file, e.g. 'data/cost/settings.yaml#year'.
function source(file, key) {
  return `data/cost/${file}.yaml#${key}`
}

// assumedWalls -> [{ rsiLevel, wall }]: the wall assumed for each RSI level, wall being a wall-builder
// selection object. baselines[name].aboveGroundWalls -> { kind: 'rsiLevel', rsi } | { kind: 'built', wall }.
// taxonomyLookup[section][key] -> { target_id, match, stands_in_for?, per_inch? }: the item to ask
// the cost system for, for each option the wall builder offers. taxonomyIds: every target_id in
// the taxonomy snapshot, sorted.
export default { settings, houseDefaults, layerRules, assumedWalls, baselines, taxonomyLookup, taxonomyIds, source }
