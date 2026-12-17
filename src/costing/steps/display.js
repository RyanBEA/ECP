// The record's display section: every figure and word the Cost tab shows, built from the rest of the record
// so a screen only formats it (ADR 0009). Dollar figures that must add up to another figure are rounded by
// M9 (roundToAddUp), the headline by M4, and per-unit figures are taken to the cent and part of no sum.
// record: the record without its display; words: data/cost/display-words.yaml.
import roundToAddUp from './roundToAddUp.js'
import roundForDisplay from './roundForDisplay.js'
import { ownPriceKey } from './ownPrices.js'
import baselineVentilationSre from '../baselineVentilation.js'
import { describePick } from './pickWords.js'
import { calculated, builtInValue, sent } from '../values.js'

const CATEGORIES = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']
const HOUSES = ['design', 'baseline']
const compact = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined))
const cents = (n) => Math.round(n * 100) / 100
const collection = (category) => (category === 'aboveGroundWalls' ? 'layers' : 'items')
const wordsSource = (key) => `data/cost/display-words.yaml#${key}`

// 2134.44 -> "2,134"
const withCommas = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')

// "2,134 sq ft of wall"; "402 sq ft of windows and 2 exterior doors"; "once per house" for items costed once.
function quantityLine(lines, words) {
  const byUnit = new Map()
  for (const line of lines) if (!byUnit.has(line.item.value.takeoffUnit)) byUnit.set(line.item.value.takeoffUnit, line.quantity)
  const numbered = [...byUnit].filter(([u]) => words.quantity_words[u].text === undefined).map(([u, quantity]) => {
    const w = words.quantity_words[u]
    const n = Math.round(quantity.value)
    return { quantity, text: `${withCommas(n)} ${n === 1 && w.one !== undefined ? w.one : w.other}` }
  })
  if (numbered.length > 0) {
    return { text: numbered.map((x) => x.text).join(' and '), of: [...new Set(numbered.flatMap((x) => x.quantity.of))] }
  }
  return { text: [...byUnit.keys()].map((u) => words.quantity_words[u].text).join(' and '), of: [] }
}

export default function buildDisplay(record, words) {
  const unit = record.settings.roundingUnitDollars.value
  const unitPath = 'settings.roundingUnitDollars'
  const picks = record.inputs.designPicks.value
  const exactPath = (category) => `differences.${category}.exact`

  const statusOf = (category) => {
    const both = HOUSES.map((h) => record.houses[h][category])
    const bad = both.find((h) => h.status === 'notApplicable') ?? both.find((h) => h.status === 'notCosted')
    return bad ? { status: bad.status, reason: bad.reason } : { status: 'costed' }
  }

  // Each house's pick in builder words; an unpicked card takes the baseline's pick, and the baseline's
  // ventilation is the one its house takes (a mini-home, a slab, a crawl space).
  const { houseType, foundation } = record.inputs.houseDetails
  const baselinePicks = record.inputs.baseline.picks.value
  const baselinePick = (category) => category === 'ventilation'
    ? { sre: baselineVentilationSre(baselinePicks.ventilation, houseType.value, foundation.value) }
    : baselinePicks[category]
  const pickDescriptions = (category) => ({
    design: describePick(category, picks[category] ?? baselinePick(category), words),
    baseline: describePick(category, baselinePick(category), words),
  })

  const costedIds = CATEGORIES.filter((c) => record.differences[c] !== null)
  const headline = record.differences.house.display
  const shown = roundToAddUp(costedIds.map((c) => record.differences[c].exact.value), headline.value, unit)
  const shownOf = Object.fromEntries(costedIds.map((c, i) => [c, shown[i]]))
  const absSum = costedIds.reduce((s, c) => s + Math.abs(record.differences[c].exact.value), 0)
  const figureOf = (category) => calculated(shownOf[category], '$', 'M9', [...costedIds.map(exactPath), 'differences.house.display', unitPath])

  const categories = CATEGORIES.map((id) => {
    const { status, reason } = statusOf(id)
    const picked = picks[id] !== null
    if (status !== 'costed') return compact({ id, status, reason, picked, bar: false, hollow: false })
    const share = absSum === 0 ? 0 : Math.abs(record.differences[id].exact.value) / absSum
    return {
      id, status, picked,
      figure: figureOf(id),
      share: calculated(share, 'fraction', 'M9', [...costedIds.map(exactPath)]),
      bar: share > 0,
      hollow: record.differences[id].exact.value < 0,
    }
  })

  // Heated volume earns points but is not costed: listed, with no figure, in no share, count or sum.
  categories.push({ id: 'heatedVolume', status: 'notCosted', reason: words.not_costed_words.heatedVolume, picked: false, bar: false, hollow: false })

  const signWord = headline.value > 0 ? 'more' : headline.value < 0 ? 'less' : 'same'

  const detail = {}
  const owned = new Set()
  for (const category of costedIds) {
    const diff = record.differences[category]
    const lines = Object.fromEntries(HOUSES.map((h) => [h, record.houses[h][category][collection(category)]]))
    const figure = figureOf(category)

    const baselineTotal = calculated(roundForDisplay(record.houses.baseline[category].cost.value, unit), '$', 'M4', [`houses.baseline.${category}.cost`, unitPath])
    const designTotal = calculated(cents(baselineTotal.value + figure.value), '$', 'M9', [`houses.baseline.${category}.cost`, unitPath, 'differences.house.display'])

    const changed = diff.madeOf.map((row, at) => ({ row, at })).filter(({ row }) => !row.same)
      .sort((a, b) => Math.abs(b.row.difference.value) - Math.abs(a.row.difference.value) || a.at - b.at)
    const rounded = roundToAddUp(changed.map(({ row }) => row.difference.value), figure.value, unit)
    const madeOf = {
      rows: changed.map(({ row, at }, i) => compact({
        slot: row.slot,
        instance: row.instance,
        description: row.description,
        designDescription: row.design?.description,
        baselineDescription: row.baseline?.description,
        ...(row.noEstimate && { noEstimate: true }),
        onlyIn: row.design && row.baseline ? null : row.design ? 'design' : 'baseline',
        unitDifference: calculated(cents(row.unitDifference.value), row.unitDifference.unit, 'M9', [`differences.${category}.madeOf[${at}].unitDifference`]),
        difference: calculated(rounded[i], '$', 'M9', [...changed.map(({ at: k }) => `differences.${category}.madeOf[${k}].difference`), `differences.${category}.exact`, unitPath]),
      })),
      unchanged: diff.madeOf.filter((row) => row.same).map((row) => compact({ slot: row.slot, instance: row.instance, description: row.description })),
    }

    let split
    if (diff.split.available) {
      const [material, labour] = roundToAddUp([diff.split.material.value, diff.split.labour.value], figure.value, unit)
      const of = [`differences.${category}.split.material`, `differences.${category}.split.labour`, ...[figure].flatMap((f) => f.of)]
      split = { available: true, material: calculated(material, '$', 'M9', of), labour: calculated(labour, '$', 'M9', of) }
    } else {
      split = { available: false, reason: diff.split.reason }
    }

    const prices = new Map()
    HOUSES.forEach((house) => lines[house].forEach((line, n) => {
      const context = line.item.value.context
      const key = ownPriceKey({ from: line.from.value, item: { context } })
      if (line.unitCost.own !== undefined) owned.add(key)
      const at = `houses.${house}.${category}.${collection(category)}[${n}].unitCost`
      if (prices.has(key)) { prices.get(key).houses.push(house); return }
      const depth = context?.installed_depth_in
      const used = line.unitCost.used
      prices.set(key, compact({
        key,
        option: line.from.value,
        context,
        slot: line.slot,
        instance: line.instance,
        description: line.description,
        houses: [house],
        used: calculated(cents(used.value), used.unit, 'M9', [`${at}.used`]),
        returned: line.unitCost.returned === null ? null : calculated(cents(line.unitCost.returned.value), line.unitCost.returned.unit, 'M9', [`${at}.returned`]),
        material: line.unitCost.split?.material,
        labour: line.unitCost.split?.labour,
        own: line.unitCost.own,
        ownIgnored: line.unitCost.ownIgnored,
        noEstimate: line.unitCost.noEstimate,
        perInch: depth === undefined ? undefined : {
          depthIn: sent(depth, 'in'),
          used: calculated(cents(used.value / depth), `${used.unit}/in`, 'M9', [`${at}.used`]),
          material: line.unitCost.split && calculated(line.unitCost.split.material.value / depth, `${used.unit}/in`, 'M9', [`${at}.split.material`]),
          labour: line.unitCost.split && calculated(line.unitCost.split.labour.value / depth, `${used.unit}/in`, 'M9', [`${at}.split.labour`]),
        },
      }))
    }))

    detail[category] = {
      totals: { baseline: baselineTotal, design: designTotal, difference: figure },
      pickDescriptions: pickDescriptions(category),
      quantityLine: quantityLine(lines.design, words),
      madeOf,
      split,
      prices: [...prices.values()],
    }
  }

  const pickedCosted = categories.filter((c) => c.status === 'costed' && c.picked).length
  const baselineId = record.inputs.baseline.id.value
  return {
    baselineName: builtInValue(words.baseline_names[baselineId], null, wordsSource(`baseline_names.${baselineId}`)),
    headline: {
      figure: headline,
      signWord: builtInValue(words.sign_words[signWord], null, wordsSource(`sign_words.${signWord}`)),
      sign: signWord,
    },
    categories,
    pickedCount: calculated(pickedCosted, 'count', 'M9', ['inputs.designPicks']),
    detail,
    ownPricesInUse: calculated(owned.size, 'count', 'M9', ['inputs.ownPrices']),
  }
}
