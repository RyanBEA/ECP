import settings from '../data/generated/cost/settings.json'
import { send } from './transport.js'

export class CostSystemUnreachableError extends Error {
  constructor(cause) {
    super('The cost system could not be reached', { cause })
    this.name = 'CostSystemUnreachableError'
  }
}

function buildRequest(items) {
  const bare = items.find((item) => !item.takeoffUnit)
  if (bare) throw new Error(`Item ${JSON.stringify(bare.itemId)} has no takeoffUnit; every item is sent with the unit it is priced in`)
  return {
    region: settings.region,
    year: settings.year,
    construction_context: settings.construction_context,
    targets: items.map((item) => ({
      target_id: item.itemId,
      takeoff_unit: item.takeoffUnit,
      ...(item.context !== undefined && { context: item.context }),
    })),
  }
}

function toEntry(estimate) {
  if (estimate.no_estimate === true) {
    return { noEstimate: true, derivation: estimate.derivation }
  }
  return estimate
}

// items: [{ itemId, takeoffUnit, context? }]. Resolves to the request and response exactly as sent and received,
// and one entry per item, in the same order.
export async function getUnitCosts(items) {
  if (items.length === 0) {
    return { request: null, response: null, entries: [] }
  }

  const request = buildRequest(items)
  let response
  try {
    response = await send(request)
  } catch (error) {
    throw new CostSystemUnreachableError(error)
  }

  const count = response?.estimates?.length ?? 0
  if (count !== items.length) {
    throw new Error(`Cost system returned ${count} estimates; expected one estimate per target (${items.length} targets)`)
  }

  return { request, response, entries: response.estimates.map(toEntry) }
}
