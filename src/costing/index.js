// The costing module's one public function. Screens call costHouse and read only the record it returns.
import { getUnitCosts } from '../costSystem/index.js'
import { prepare, calculate } from './engine.js'

export { CostSystemUnreachableError } from '../costSystem/index.js'
export { InvalidHouseDetailsError } from './errors.js'

// { houseDetails, designPicks, baselineId } -> Promise<record>. Asks the cost system once per house
// that has items to price (design first, then baseline); rejects without a partial record if it cannot.
export async function costHouse(input) {
  const prepared = prepare(input)
  const answers = {}
  for (const house of ['design', 'baseline']) {
    const { layers } = prepared.houses[house]
    answers[house] = layers ? await getUnitCosts(layers.map((layer) => layer.item)) : null
  }
  return calculate(prepared, answers)
}
