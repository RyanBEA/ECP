// Writes one JSON file per cost-layer YAML file into src/data/generated/cost/, plus
// taxonomy-ids.json: the sorted target_ids of the taxonomy snapshot.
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
}

export function generateCost() {
  mkdirSync(outDir, { recursive: true })
  const cost = loadCost()
  for (const [prop, data] of Object.entries(cost)) {
    writeFileSync(join(outDir, OUTPUT_NAMES[prop]), JSON.stringify(data, null, 2) + '\n')
    console.log(`  cost/${OUTPUT_NAMES[prop]}`)
  }
}
