// M2 for any category: category cost = sum of (unit cost used x quantity) over its items; M8: the
// category's material and labour the same way, when every item has a split.
// items: [{ quantity, part?, description, item, unitCost }] after applyOwnPrices.
// A water heater part with no estimate counts as $0 (item.part); any other item with no estimate makes the
// category notCosted.
export default function costCategory(items) {
  const missing = items.find((i) => i.unitCost.noEstimate && !i.part)
  if (missing) {
    return { status: 'notCosted', reason: `The cost system has no estimate for ${missing.description} (${missing.item.itemId}).` }
  }
  const costed = items.map((i) => ({ ...i, cost: i.unitCost.used * i.quantity }))
  const sum = (pick) => costed.reduce((s, i) => s + pick(i), 0)
  const hasSplit = costed.every((i) => i.unitCost.split !== null)
  return {
    status: 'costed',
    items: costed,
    cost: sum((i) => i.cost),
    split: hasSplit ? { material: sum((i) => i.unitCost.split.material * i.quantity), labour: sum((i) => i.unitCost.split.labour * i.quantity) } : null,
  }
}
