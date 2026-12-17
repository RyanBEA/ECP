// Prints every row of data/cost/taxonomy-lookup.yaml and data/cost/water-heater-parts.yaml that is not
// an exact match, one per line, tab-separated: where it is, target_id, match. Since every option has
// its own item on the measures list (Ryan, 2026-12-11), it should print nothing; the loader rejects
// such a row first. Usage: npm run --silent cost:nearest
import { loadCost } from './loadCost.js'

const { taxonomyLookup, waterHeaterParts } = loadCost()
const rows = []
for (const [section, byKey] of Object.entries(taxonomyLookup.aboveGroundWalls)) {
  for (const [key, row] of Object.entries(byKey)) rows.push([`aboveGroundWalls.${section}.${key}`, row])
}
for (const [key, row] of Object.entries(taxonomyLookup.belowGradeWalls)) rows.push([`belowGradeWalls.${key}`, row])
for (const category of ['windowsDoors', 'airtightness', 'ventilation', 'waterHeating']) {
  for (const [key, list] of Object.entries(taxonomyLookup[category])) {
    list.forEach((row, i) => rows.push([`${category}.${key}[${i}]`, row]))
  }
}
for (const [key, list] of Object.entries(waterHeaterParts)) {
  list.forEach((row, i) => rows.push([`water-heater-parts.${key}[${i}]`, row]))
}
for (const [where, row] of rows) {
  if (row.match !== 'exact') console.log([where, row.target_id, row.match].join('\t'))
}
