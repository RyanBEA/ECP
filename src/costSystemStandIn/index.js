// Stand-in for the external cost system. answer(request) -> Promise<response>, shaped as
// docs/cost-system-contract.md describes, from the invented placeholder table in table.json.
// It knows nothing about walls or houses: each answer is built from the request and one table row.
// A row has a takeoff_unit (a target asked for in another unit gets no_estimate), and an amount_overall
// that is one of: flat; per_inch (times context.installed_depth_in); or by_context, one table per context
// key, { <key>: { <value>: amount } }, whose amounts for the keys the row lists are added together.
// Material and labour come from the row's amount_material and amount_labour, or from material_share
// (material = share of the overall amount, labour = the rest); a row with neither gives null for both.
// Delete this folder, and change the wiring in src/costSystem/transport.js, when the real API exists.
import table from './table.json'

const noEstimate = (target_id, derivation) => ({ target_id, no_estimate: true, derivation })
const cents = (n) => Math.round(n * 1e6) / 1e6

function priced(row, target) {
  if (row.per_inch) {
    const depth = target.context?.installed_depth_in
    if (typeof depth !== 'number') {
      return { no: 'Placeholder: this target is priced per inch and the request carries no context.installed_depth_in, so no estimate can be given.' }
    }
    return {
      overall: row.amount_overall * depth,
      material: row.amount_material === undefined ? null : row.amount_material * depth,
      labour: row.amount_labour === undefined ? null : row.amount_labour * depth,
    }
  }
  let overall = row.amount_overall
  if (row.by_context) {
    overall = 0
    for (const [key, byValue] of Object.entries(row.by_context)) {
      const value = target.context?.[key]
      const amount = value === undefined ? undefined : byValue[String(value)]
      if (amount === undefined) {
        const sent = value === undefined ? 'the request carries no context.' + key : `it has no answer for context.${key} = ${JSON.stringify(value)}`
        return { no: `Placeholder: this target is priced by context.${key}; ${sent}, so no estimate can be given.` }
      }
      overall += amount
    }
  }
  if (row.material_share !== undefined) {
    const material = cents(overall * row.material_share)
    return { overall, material, labour: cents(overall - material) }
  }
  return { overall, material: row.amount_material ?? null, labour: row.amount_labour ?? null }
}

function entryFor(request, target) {
  const row = table[target.target_id]
  if (!row) {
    return noEstimate(target.target_id, 'Placeholder: no row for this target in the stand-in table, so no estimate can be given.')
  }
  if (target.takeoff_unit !== row.takeoff_unit) {
    const asked = target.takeoff_unit === undefined ? 'no unit' : target.takeoff_unit
    return noEstimate(target.target_id, `Placeholder: this target is priced in ${row.takeoff_unit} and the request asked for ${asked}, so no estimate can be given.`)
  }
  const amounts = priced(row, target)
  if (amounts.no) return noEstimate(target.target_id, amounts.no)
  return {
    target_id: target.target_id,
    takeoff_unit: target.takeoff_unit,
    amount_overall: amounts.overall,
    amount_material: amounts.material,
    amount_labour: amounts.labour,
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
