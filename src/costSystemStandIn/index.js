// Stand-in for the external cost system. answer(request) -> Promise<response>, shaped as
// docs/cost-system-contract.md describes, from the invented placeholder table in table.json.
// It knows nothing about walls or houses: each answer is built from the request and one table row.
// Delete this folder, and change the wiring in src/costSystem/transport.js, when the real API exists.
import table from './table.json'

const noEstimate = (target_id, derivation) => ({ target_id, no_estimate: true, derivation })

function entryFor(request, target) {
  const row = table[target.target_id]
  if (!row) {
    return noEstimate(target.target_id, 'Placeholder: no row for this target in the stand-in table, so no estimate can be given.')
  }
  let amountOverall = row.amount_overall
  if (row.per_inch) {
    const depth = target.context?.installed_depth_in
    if (typeof depth !== 'number') {
      return noEstimate(target.target_id, 'Placeholder: this target is priced per inch and the request carries no context.installed_depth_in, so no estimate can be given.')
    }
    amountOverall = row.amount_overall * depth
  }
  return {
    target_id: target.target_id,
    takeoff_unit: target.takeoff_unit,
    amount_overall: amountOverall,
    amount_material: row.amount_material ?? null,
    amount_labour: row.amount_labour ?? null,
    amount_components: null,
    field_availability: { n_total: 0, n_overall: 0, n_material: 0, n_labour: 0 },
    currency: 'CAD',
    region_requested: request.region,
    region_used: request.region,
    year_requested: request.year,
    year_used: request.year,
    certainty: { tier: row.resolution_applied.target_match === 'backstop' ? 'backstop' : 'low', sample_size: 0 },
    resolution_applied: {
      ...row.resolution_applied,
      ...(row.resolution_applied.drawn_from && { drawn_from: [...row.resolution_applied.drawn_from] }),
    },
    derivation: row.derivation,
  }
}

export function answer(request) {
  return new Promise((resolve) => {
    setTimeout(() => resolve({ estimates: request.targets.map((target) => entryFor(request, target)) }), 0)
  })
}
