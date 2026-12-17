// M8 Material and labour (docs/methodology/cost-layer.md): the overall amount divided by the shares of the
// material and labour amounts the cost system returned. null when the entry has no usable pair: either
// missing or negative, or both zero. The returned amounts are used only for their shares.
export default function split(entry) {
  const { amount_overall: overall, amount_material: m, amount_labour: l } = entry
  if (typeof overall !== 'number' || typeof m !== 'number' || typeof l !== 'number') return null
  if (m < 0 || l < 0 || m + l <= 0) return null
  const material = overall * (m / (m + l))
  return { material, labour: overall - material }
}
