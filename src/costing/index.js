// The costing module's one public function. Screens call costHouse and read only the record it returns.
import builtIn from './builtIn.js'
import { storedHouse } from './steps/storedHouse.js'
import { costResolvedHouse } from './engine.js'

export { CostSystemUnreachableError } from '../costSystem/index.js'
export { InvalidHouseDetailsError } from './errors.js'
export { baselineContents, houseSummary, houseDescription, baselineName } from './words.js'

// { houseDetails, designPicks, baselineId, ownPrices = [] } -> Promise<record>. Throws InvalidHouseDetailsError for
// choices that name no stored house; asks the cost system once per category per house, and rejects with
// CostSystemUnreachableError, untouched and with no partial record, if it cannot be reached.
export async function costHouse({ houseDetails, designPicks, baselineId, ownPrices = [] }) {
  const resolved = { ...storedHouse(houseDetails, builtIn), houseType: houseDetails.houseType, choices: houseDetails }
  return costResolvedHouse(resolved, { designPicks, baselineId, ownPrices })
}
