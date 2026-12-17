// Writes one JSON file per cost-layer YAML file into src/data/generated/cost/, plus
// taxonomy-ids.json: the sorted target_ids of the measures-list reference.
import { mkdirSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { loadCost } from './loadCost.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '..', 'src', 'data', 'generated', 'cost')

const OUTPUT_NAMES = {
  settings: 'settings.json',
  houseDefaults: 'house-defaults.json',
  layerRules: 'layer-rules.json',
  assumedWalls: 'assumed-walls.json',
  baselines: 'baselines.json',
  taxonomyLookup: 'taxonomy-lookup.json',
  taxonomyIds: 'taxonomy-ids.json',
  waterHeaterParts: 'water-heater-parts.json',
  assumedFoundations: 'assumed-foundations.json',
  displayWords: 'display-words.json',
}

export const generatedCostDir = outDir

// The content of every generated cost file, by file name, built from data/cost/ without writing.
export function buildCostJson() {
  const out = {}
  for (const [prop, data] of Object.entries(loadCost())) out[OUTPUT_NAMES[prop]] = data
  return out
}

export function generateCost() {
  mkdirSync(outDir, { recursive: true })
  for (const [name, data] of Object.entries(buildCostJson())) {
    writeFileSync(join(outDir, name), JSON.stringify(data, null, 2) + '\n')
    console.log(`  cost/${name}`)
  }
}
