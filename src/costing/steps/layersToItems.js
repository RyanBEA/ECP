// Step 4: each layer is matched to the item the cost system is asked to price, through the
// taxonomy lookup.
const round4 = (x) => Math.round(x * 10000) / 10000

export default function layersToItems(layers, builtIn) {
  const out = []
  for (const layer of layers) {
    const { section, key } = layer.lookup
    const row = builtIn.taxonomyLookup[section]?.[key]
    if (!row) return { status: 'notCosted', reason: `no lookup row for ${section} "${key}"` }
    const item = { itemId: row.target_id }
    if (row.per_inch && layer.depthIn !== undefined) item.context = { installed_depth_in: round4(layer.depthIn) }
    const costed = { ...layer, item, match: row.match }
    if (row.match === 'nearest') costed.standsInFor = row.stands_in_for
    out.push(costed)
  }
  return { status: 'ok', layers: out }
}
