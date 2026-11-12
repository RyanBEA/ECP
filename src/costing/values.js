// The five kinds of Value in a record. Each is a plain object with its keys in a fixed order, so a
// record serialises the same way every time. `unit` is null where a figure has none.
export const user = (value, unit = null) => ({ value, unit, kind: 'user' })
export const sent = (value, unit = null) => ({ value, unit, kind: 'sent' })
export const returned = (value, unit = null) => ({ value, unit, kind: 'returned' })
// formula: 'M1' to 'M4' (docs/methodology/cost-layer.md); of: the names of the operands.
export const calculated = (value, unit, formula, of) => ({ value, unit: unit ?? null, kind: 'calculated', formula, of })
// from: where the built-in value lives, e.g. 'data/cost/settings.yaml#year'.
export const builtInValue = (value, unit, from) => ({ value, unit: unit ?? null, kind: 'builtIn', from })
