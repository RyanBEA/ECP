// Prints every nearest-match row of data/cost/taxonomy-lookup.yaml, one per line, tab-separated:
// section, key, target_id, stands_in_for. These are the wall-builder options the taxonomy snapshot
// has no item for. Usage: npm run --silent cost:nearest
import { loadCost } from './loadCost.js'

const { taxonomyLookup } = loadCost()
for (const [section, rows] of Object.entries(taxonomyLookup)) {
  for (const [key, row] of Object.entries(rows)) {
    if (row.match === 'nearest') {
      console.log([section, key, row.target_id, row.stands_in_for].join('\t'))
    }
  }
}
