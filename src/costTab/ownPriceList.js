// The builder's own prices as the list costHouse takes: [{ option, context?, material?, labour?, total?, unit, typedOn }].
// An entry is found by its option and context, the same two things the costing files an own price under (ADR 0013);
// the installed depth is not part of it. Pure: no cost arithmetic, and the list given is never changed.
const FIELDS = ['material', 'labour', 'total']
const contextKey = (context) => JSON.stringify(
  Object.entries(context ?? {}).filter(([name]) => name !== 'installed_depth_in').sort(([a], [b]) => (a < b ? -1 : 1)),
)
const same = (entry, price) => entry.option === price.option && contextKey(entry.context) === contextKey(price.context)

// price: a display price entry ({ option, context?, unit }). The own entry for it, or undefined.
export function typedFor(list, price) {
  return list.find((entry) => same(entry, price))
}

// Sets (a number) or clears (undefined) one typed field of the entry for price. An entry with no field left goes.
export function setTyped(list, price, field, number, typedOn) {
  if (!FIELDS.includes(field)) throw new Error(`no such own price field: ${field}`)
  const found = typedFor(list, price)
  const base = found ?? { option: price.option, ...(price.context && { context: price.context }) }
  const next = { ...base, unit: price.unit, typedOn }
  if (number === undefined) delete next[field]
  else next[field] = number
  const kept = FIELDS.some((f) => next[f] !== undefined)
  const others = list.filter((entry) => entry !== found)
  return kept ? [...others, next] : others
}
