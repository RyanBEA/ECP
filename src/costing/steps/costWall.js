// M2 Cost of a wall (docs/methodology/cost-layer.md): layer cost = unit cost x opaque wall;
// wall cost = sum of the layer costs. The unit cost is the entry's amount_overall. No rounding.
export default function costWall(layers, entries, areaSqFt) {
  if (entries.length !== layers.length) {
    throw new Error(`${entries.length} entries for ${layers.length} layers`)
  }
  const missing = entries.findIndex((e) => e.noEstimate)
  if (missing !== -1) {
    return { status: 'notCosted', reason: `no estimate for ${layers[missing].item.itemId}: ${entries[missing].derivation}` }
  }
  const costed = layers.map((layer, i) => {
    const entry = entries[i]
    const unitCost = entry.amount_overall
    return { ...layer, unitCost, entry, drawnFrom: entry.resolution_applied, cost: unitCost * areaSqFt }
  })
  return {
    status: 'costed',
    layers: costed,
    unitTotal: costed.reduce((sum, l) => sum + l.unitCost, 0),
    cost: costed.reduce((sum, l) => sum + l.cost, 0),
  }
}
