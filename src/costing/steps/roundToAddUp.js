// M9 Rounding that adds up (docs/methodology/cost-layer.md): a list of figures that must add up to a figure
// already shown. Each figure is taken to the cent and rounded down to the unit; one unit then goes to the
// figures with the largest remainders until the list adds up to the target. Ties: the larger exact figure
// in absolute terms, then list order. Every figure ends within one unit of its exact value.
// figures: dollars; target: dollars, a multiple of unit; unit: dollars, a whole number of cents.
// The arithmetic is in whole cents. Returns the rounded figures in list order.
export default function roundToAddUp(figures, target, unit, { grain = 0.01 } = {}) {
  // grain: the precision each figure is first taken to (the cent, by default). A pair of per-unit prices
  // rounded to the cent must keep its fractions of a cent to know which part gets the extra cent.
  const perDollar = Math.round(1 / grain)
  const unitCents = Math.round(unit * perDollar)
  if (!Number.isFinite(unit) || unitCents < 1 || Math.abs(unit * perDollar - unitCents) > 1e-6 * perDollar / 100) {
    throw new Error(`rounding unit must be a whole number of ${grain} dollars above 0, got ${String(unit)}`)
  }
  const targetCents = Math.round(target * perDollar)
  if (!Number.isFinite(targetCents) || targetCents % unitCents !== 0) {
    throw new Error(`the target ${String(target)} must be a multiple of the rounding unit ${String(unit)}`)
  }
  const cents = figures.map((f) => {
    if (!Number.isFinite(f)) throw new Error(`cannot round figure ${String(f)}`)
    return Math.round(f * perDollar)
  })
  const floors = cents.map((c) => Math.floor(c / unitCents) * unitCents)
  const remainders = cents.map((c, i) => c - floors[i])
  const missing = (targetCents - floors.reduce((a, b) => a + b, 0)) / unitCents
  const givers = remainders.filter((r) => r > 0).length
  if (!Number.isInteger(missing) || missing < 0 || missing > givers) {
    throw new Error(`these figures cannot add up to ${String(target)} within one rounding unit each`)
  }
  const order = cents.map((_, i) => i)
    .filter((i) => remainders[i] > 0)
    .sort((a, b) => remainders[b] - remainders[a] || Math.abs(cents[b]) - Math.abs(cents[a]) || a - b)
  const out = [...floors]
  for (const i of order.slice(0, missing)) out[i] += unitCents
  return out.map((c) => (c === 0 ? 0 : c / perDollar))
}
