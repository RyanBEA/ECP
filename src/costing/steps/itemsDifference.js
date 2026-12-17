// M3 for a category costed item by item (every category but above-ground walls): the same rows as
// difference() gives a wall, one per slot, from the costed items of each house. A row is `same` only when
// both houses have the same item, context and unit cost used. Numbers stay exact and plain; the engine
// puts them in the record. Returns null when either house was not costed.
const sameValue = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
const keyOf = (i) => `${i.slot}|${i.instance ?? ''}`

export default function itemsDifference(design, baseline) {
  if (design.status !== 'costed' || baseline.status !== 'costed') return null
  const baselineByKey = new Map(baseline.items.map((i) => [keyOf(i), i]))
  const designKeys = new Set(design.items.map(keyOf))
  const pairs = [
    ...design.items.map((d) => [d, baselineByKey.get(keyOf(d)) ?? null]),
    ...baseline.items.filter((b) => !designKeys.has(keyOf(b))).map((b) => [null, b]),
  ]
  const madeOf = pairs.map(([d, b]) => {
    const unitDifference = (d?.unitCost.used ?? 0) - (b?.unitCost.used ?? 0)
    return {
      slot: (d ?? b).slot,
      instance: (d ?? b).instance,
      design: d ?? null,
      baseline: b ?? null,
      same: !!d && !!b && d.item.itemId === b.item.itemId && sameValue(d.item.context, b.item.context) && d.unitCost.used === b.unitCost.used,
      unitDifference,
      difference: (d?.cost ?? 0) - (b?.cost ?? 0),
    }
  })
  return { exact: design.cost - baseline.cost, madeOf }
}
