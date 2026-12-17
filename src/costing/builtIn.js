// Built-in values: the values and rules fixed inside the tool, read from the JSON that
// scripts/generateCost.js builds from data/cost/*.yaml (ADR 0004).
import settings from '../data/generated/cost/settings.json'
import houseDefaults from '../data/generated/cost/house-defaults.json'
import layerRules from '../data/generated/cost/layer-rules.json'
import assumedWalls from '../data/generated/cost/assumed-walls.json'
import baselines from '../data/generated/cost/baselines.json'
import taxonomyLookup from '../data/generated/cost/taxonomy-lookup.json'
import taxonomyIds from '../data/generated/cost/taxonomy-ids.json'
import waterHeaterParts from '../data/generated/cost/water-heater-parts.json'
import assumedFoundations from '../data/generated/cost/assumed-foundations.json'
import displayWords from '../data/generated/cost/display-words.json'

// The `from` of a Value that came from a built-in file, e.g. 'data/cost/settings.yaml#year'.
function source(file, key) {
  return `data/cost/${file}.yaml#${key}`
}

// assumedWalls -> [{ rsiLevel, wall }]: the wall assumed for each RSI level, wall being a wall-builder
// selection object. baselines[name].aboveGroundWalls -> { kind: 'rsiLevel', rsi } | { kind: 'built', wall }.
// taxonomyLookup[category]: the items to ask the cost system for, for each option the tool offers.
// aboveGroundWalls[section][key] and belowGradeWalls[key] -> { target_id, takeoff_unit, match, per_inch?,
// description? }; the other four categories [key] -> [{ slot, description, target_id, takeoff_unit,
// match, context?, house_context? }]. waterHeaterParts[heater key] -> the parts, rows of that shape.
// assumedFoundations -> [{ rsiLevel, layers: [{ slot, key }] }], keys into belowGradeWalls.
// displayWords: { quantity_words: { [takeoff unit]: { one?, other?, text? } }, sign_words: { more, less, same } }.
// taxonomyIds: every target_id on the measures-list reference, sorted.
export default {
  settings, houseDefaults, layerRules, assumedWalls, baselines, taxonomyLookup, taxonomyIds, waterHeaterParts,
  assumedFoundations, displayWords, source,
}
