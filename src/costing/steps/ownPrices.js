// A builder's own prices (cost tab design 5.6). An own price is filed under an option of the tool plus the
// context that changes its unit cost, and replaces the returned unit cost of that option wherever it
// appears, in either house. Typed per unit as { material?, labour?, total? }; a per-inch fill is typed
// per inch per sq ft and multiplied by the layer's depth.
import split from './split.js'

const UNIT = { per_sqft_wall: '$/sqft', per_sqft_basement_wall: '$/sqft', per_sqft_window: '$/sqft', per_opening: '$/opening', per_dwelling_unit: '$/dwelling unit' }
const IGNORED = 'Needs both material and labour, or a total, because the cost system returned no split for this item.'

// The key an own price is filed under: the option (an item's `from`) plus the context that changes its
// price. The installed depth is left out: a per-inch price serves every depth.
export function ownPriceKey(item) {
  const context = Object.entries(item.item.context ?? {})
    .filter(([name]) => name !== 'installed_depth_in').sort(([a], [b]) => (a < b ? -1 : 1))
  return [item.from, ...context.map(([name, value]) => `${name}=${value}`)].join('|')
}

const typed = (price, name) => {
  const value = price?.[name]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`own price ${name} must be a number of 0 or more, got ${JSON.stringify(value)}`)
  }
  return value
}

// items: [{ ..., entry }] -> the same items with unitCost { returned, own?, used, split, unit, noEstimate?,
// ownIgnored? }. returned is null where the cost system had no estimate.
export function applyOwnPrices(items, ownPrices) {
  return items.map((it) => {
    const { entry } = it
    // An entry with no usable overall amount is treated as no estimate.
    const none = entry.noEstimate === true || typeof entry.amount_overall !== 'number' || !Number.isFinite(entry.amount_overall)
    const returned = none ? null : entry.amount_overall
    const returnedSplit = none ? null : split(entry)
    const unit = UNIT[it.item.takeoffUnit]
    const base = { returned, used: returned ?? 0, split: returnedSplit, unit }
    const price = Object.hasOwn(ownPrices ?? {}, ownPriceKey(it)) ? ownPrices[ownPriceKey(it)] : undefined
    const material = typed(price, 'material'), labour = typed(price, 'labour'), total = typed(price, 'total')
    const depth = it.item.context?.installed_depth_in
    const perInch = depth !== undefined
    const k = perInch ? depth : 1
    const own = (values) => ({ ...values, ...(perInch && { perInch: true }) })
    const result = (extra) => ({ ...it, unitCost: { ...base, ...extra } })
    let found
    if (material !== undefined && labour !== undefined) {
      found = { used: (material + labour) * k, split: { material: material * k, labour: labour * k }, own: own({ material, labour, total: material + labour }) }
    } else if (total !== undefined) {
      found = { used: total * k, split: null, own: own({ total }) }
    } else if ((material !== undefined || labour !== undefined) && returnedSplit) {
      const m = material !== undefined ? material * k : returnedSplit.material
      const l = labour !== undefined ? labour * k : returnedSplit.labour
      found = { used: m + l, split: { material: m, labour: l }, own: own({ ...(material !== undefined && { material }), ...(labour !== undefined && { labour }) }) }
    } else if (material !== undefined || labour !== undefined) {
      return result({ ownIgnored: IGNORED, ...(none && { noEstimate: true }) })
    }
    if (found) return result(found)
    return result(none ? { noEstimate: true } : {})
  })
}

// The caller's list of own prices [{ option, context?, material?, labour?, total? }] -> { [ownPriceKey]: { material?, labour?, total? } }.
// A later entry for the same key replaces an earlier one.
export function ownPricesByKey(list) {
  if (!Array.isArray(list)) throw new Error('ownPrices must be a list')
  const out = {}
  for (const { option, context, material, labour, total } of list) {
    out[ownPriceKey({ from: option, item: { context } })] = { material, labour, total }
  }
  return out
}
