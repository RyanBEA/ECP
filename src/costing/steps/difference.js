// M3 Difference (docs/methodology/cost-layer.md): design cost minus baseline cost, kept exact, and
// what it is made of: per layer, (design unit cost - baseline unit cost) x opaque wall, a layer only
// one wall has counting in full. A row is `same` only when both walls have the same item at the same
// unit cost, so an own price on one of two options matched to one item makes a difference. Returns null when either wall was not costed.
const sameValue = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

const side = (layer) => layer && {
  itemId: layer.item.itemId,
  context: layer.item.context,
  description: layer.description,
  match: layer.match,
  drawnFrom: layer.drawnFrom,
  unitCost: layer.unitCost,
}

export default function difference(design, baseline, areaSqFt) {
  if (design.status !== 'costed' || baseline.status !== 'costed') return null
  const keyOf = (l) => `${l.slot}|${l.instance}`
  const baselineByKey = new Map(baseline.layers.map((l) => [keyOf(l), l]))
  const designKeys = new Set(design.layers.map(keyOf))
  const pairs = [
    ...design.layers.map((l) => [l, baselineByKey.get(keyOf(l)) ?? null]),
    ...baseline.layers.filter((l) => !designKeys.has(keyOf(l))).map((l) => [null, l]),
  ]
  const madeOf = pairs.map(([d, b]) => {
    const unitDifference = (d?.unitCost ?? 0) - (b?.unitCost ?? 0)
    return {
      slot: (d ?? b).slot,
      instance: (d ?? b).instance,
      design: side(d),
      baseline: side(b),
      same: !!d && !!b && d.item.itemId === b.item.itemId && sameValue(d.item.context, b.item.context) && d.unitCost === b.unitCost,
      unitDifference,
      difference: unitDifference * areaSqFt,
    }
  })
  return { exact: design.cost - baseline.cost, madeOf }
}
