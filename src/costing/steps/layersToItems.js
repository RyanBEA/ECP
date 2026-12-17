// Step 4: each layer is matched to the item the cost system is asked to price, through the
// above-ground section of the taxonomy lookup. The item carries its takeoff unit, and a fill's
// installed depth as context.

export default function layersToItems(layers, builtIn) {
  const out = []
  for (const layer of layers) {
    const { section, key } = layer.lookup
    const row = builtIn.taxonomyLookup.aboveGroundWalls[section]?.[key]
    if (!row) return { status: 'notCosted', reason: `no lookup row for ${section} "${key}"` }
    const item = { itemId: row.target_id, takeoffUnit: row.takeoff_unit }
    if (row.per_inch && layer.depthIn !== undefined) item.context = { installed_depth_in: layer.depthIn }
    out.push({ ...layer, item, match: row.match })
  }
  return { status: 'ok', layers: out }
}
