// npm run cost:record -- <input.json>
// Prints the record of a costed house. The input file is { houseDetails (the five choices), designPicks, baselineId, ownPrices? }.
import fs from 'node:fs'
import { costHouse } from '../src/costing/index.js'

const file = process.argv[2]
if (!file) {
  console.error('Usage: npm run cost:record -- <input.json>')
  process.exit(1)
}
try {
  const record = await costHouse(JSON.parse(fs.readFileSync(file, 'utf8')))
  console.log(JSON.stringify(record, null, 2))
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
