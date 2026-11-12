// M4 Rounding for display (docs/methodology/cost-layer.md): the nearest multiple of the rounding
// unit, a figure exactly half way rounding away from zero. Applied once, to a figure about to be shown.
export default function roundForDisplay(amount, unit) {
  if (!Number.isFinite(amount)) throw new Error(`cannot round amount ${String(amount)}`)
  if (!Number.isFinite(unit) || unit <= 0) throw new Error(`rounding unit must be a number above 0, got ${String(unit)}`)
  const rounded = Math.sign(amount) * Math.floor(Math.abs(amount) / unit + 0.5) * unit
  return rounded === 0 ? 0 : rounded
}
