// How the Cost tab writes a figure it was given. Formatting only: a figure is never added to, subtracted from,
// multiplied or rounded here (ADR 0009); the record's display section did all of that.
const MINUS = '\u2212'
const grouped = (n, digits) => Math.abs(n).toLocaleString('en-CA', { minimumFractionDigits: digits, maximumFractionDigits: digits })

// A Value ({ value, unit, ... }) or a bare number -> the number.
export const numberOf = (figure) => (figure !== null && typeof figure === 'object' ? figure.value : figure)

// $22,500 (no sign; the sign word says more or less).
export const money = (figure) => `$${grouped(numberOf(figure), 0)}`
// $1.30, to the cent, for a per-unit figure.
export const money2 = (figure) => `$${grouped(numberOf(figure), 2)}`

// With the sign the display section gave: more -> +$X, less -> −$X, same -> $X.
const signed = (text, sign) => (sign === 'more' ? `+${text}` : sign === 'less' ? `${MINUS}${text}` : text)
export const signedMoney = (figure, sign) => signed(money(figure), sign)
export const signedMoney2 = (figure, sign) => signed(money2(figure), sign)

// "$/sqft" -> "/sqft": the unit as written after a per-unit figure.
export const perUnit = (unit) => (typeof unit === 'string' && unit.startsWith('$') ? unit.slice(1) : unit)

// The words a Value carries (a built-in word is a Value; a few are plain strings).
export const wordOf = (x) => (x !== null && typeof x === 'object' ? x.value : x)
