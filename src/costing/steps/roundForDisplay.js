// M4 Rounding for display (docs/methodology/cost-layer.md): the nearest multiple of the rounding
// unit, a figure exactly half way rounding away from zero. Applied once, to a figure about to be shown.
// The figure is first taken to the nearest cent, and the arithmetic is done in whole cents, so that
// floating-point noise far smaller than a cent cannot move a tie.
export default function roundForDisplay(amount, unit) {
  if (!Number.isFinite(amount)) throw new Error(`cannot round amount ${String(amount)}`)
  if (!Number.isFinite(unit) || unit <= 0) throw new Error(`rounding unit must be a number above 0, got ${String(unit)}`)
  const unitCents = Math.round(unit * 100)
  if (unitCents < 1 || Math.abs(unit * 100 - unitCents) > 1e-6) {
    throw new Error(`rounding unit must be a whole number of cents, got ${String(unit)}`)
  }
  const cents = Math.round(Math.abs(amount) * 100)
  const steps = Math.floor((2 * cents + unitCents) / (2 * unitCents))
  const rounded = (Math.sign(amount) * steps * unitCents) / 100
  return rounded === 0 ? 0 : rounded
}
