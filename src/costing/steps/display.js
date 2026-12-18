// The record's display section: every figure and word the Cost tab shows, built from the rest of the record
// so a screen only formats it (ADR 0009). Dollar figures that must add up to another figure are rounded by
// M9 (roundToAddUp), the headline by M4, and per-unit figures are taken to the cent and part of no sum.
// record: the record without its display; words: data/cost/display-words.yaml.
import roundToAddUp from './roundToAddUp.js'
import roundForDisplay from './roundForDisplay.js'
import { ownPriceKey } from './ownPrices.js'
import baselineVentilationSre from '../baselineVentilation.js'
import { describePick, describePicks, describeWallInSentence, fill } from './pickWords.js'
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

// A row's words as the mock-up writes them: { layerName?, changeWords? }. Words only (display-words.yaml, row_words).
function rowWords(row, words) {
  const r = words.row_words
  const layer = r.layer_names[row.slot]
  const out = {}
  if (layer) out.layerName = layer.name
  const strip = (text) => {
    if (!layer) return text
    const rest = text.replace(new RegExp(`\\s*\\b${layer.name.split(' ').pop().toLowerCase()}\\b`, 'i'), '').trim()
    return rest === '' ? text : rest
  }
  const inch = (text) => text.replaceAll('"', words.short_words.wall.inch)
  const [from, to] = [row.baseline?.description, row.design?.description]
  if (from === undefined || to === undefined) {
    out.changeWords = fill(r.between, { from: from === undefined ? r.none : inch(strip(from)), to: to === undefined ? r.none : inch(strip(to)) })
  } else if (from !== to) {
    const a = from.split(' ')
    const b = to.split(' ')
    const at = a.length === b.length ? a.map((t, i) => (t === b[i] ? -1 : i)).filter((i) => i >= 0) : []
    if (layer?.compact && at.length === 1) {
      const shared = a.filter((_, i) => i !== at[0]).join(' ')
      out.changeWords = inch(`${fill(r.between, { from: a[at[0]], to: b[at[0]] })} ${shared}`)
    } else out.changeWords = fill(r.between, { from: inch(from), to: inch(to) })
  }
  return out
}

const signOf = (value) => (value > 0 ? 'more' : value < 0 ? 'less' : 'same')

// record: the record without its display; words: data/cost/display-words.yaml; assumed: { walls: the assumed
// above-ground walls [{ rsiLevel, wall }] } for saying which wall an RSI level was costed as.
export default function buildDisplay(record, words, assumed) {
  const signWordOf = (sign) => builtInValue(words.sign_words[sign], null, wordsSource(`sign_words.${sign}`))
  const nameOf = (id) => builtInValue(words.category_names[id], null, wordsSource(`category_names.${id}`))
  const signed = (value) => { const sign = signOf(value); return { sign, signWord: signWordOf(sign) } }
  const unit = record.settings.roundingUnitDollars.value
  const unitPath = 'settings.roundingUnitDollars'
  // Inside an opened category figures are shown to this finer unit (Ryan, 2026-12-17).
  const detailUnit = record.settings.detailRoundingUnitDollars.value
  const detailUnitPath = 'settings.detailRoundingUnitDollars'
  // A wall not finished on the Points tab is unpicked: it takes the baseline's pick, and says so.
  const given = record.inputs.designPicks.value
  const picks = Object.fromEntries(Object.entries(given).map(([c, p]) => [c, p?.kind === 'notFinished' ? null : p]))
  const notFinished = (id) => given[id]?.kind === 'notFinished'
  const baselineName = words.baseline_names[record.inputs.baseline.id.value]
  const exactPath = (category) => `differences.${category}.exact`

  const statusOf = (category) => {
    const both = HOUSES.map((h) => record.houses[h][category])
    const bad = both.find((h) => h.status === 'notApplicable') ?? both.find((h) => h.status === 'notCosted')
    if (!bad) return { status: 'costed' }
    if (bad.status === 'notApplicable') return { status: bad.status, reason: bad.reason }
    // A not-costed reason is the tool's own working; the builder reads one of two sentences.
    const r = words.not_costed_reasons
    return { status: bad.status, reason: bad.reason === 'wall not finished' ? r.wallNotFinished : r.noPrice }
  }

  // Each house's pick in builder words; an unpicked card takes the baseline's pick, and the baseline's
  // ventilation is the one its house takes (a mini-home, a slab, a crawl space).
  const { houseType, foundation } = record.inputs.houseDetails
  const baselinePicks = record.inputs.baseline.picks.value
  const baselinePick = (category) => category === 'ventilation'
    ? { sre: baselineVentilationSre(baselinePicks.ventilation, houseType.value, foundation.value) }
    : baselinePicks[category]
  const pickDescriptions = (category) => describePicks(category, picks[category] ?? baselinePick(category), baselinePick(category), words)
  // A pick by RSI level only is costed as an assumed wall: for each house where that is so, the pick in words and
  // the wall it was costed as. Houses costed as the pick says (a built wall, any other card) are left out.
  const costedAs = (category) => {
    const out = {}
    for (const house of HOUSES) {
      const pick = house === 'design' ? picks[category] ?? baselinePick(category) : baselinePick(category)
      let wall
      if (category === 'aboveGroundWalls' && pick.kind === 'rsiLevel') {
        wall = describeWallInSentence(assumed.walls.find((w) => w.rsiLevel === pick.rsi).wall, words)
      } else if (category === 'belowGradeWalls' && record.houses[house][category].items) {
        wall = record.houses[house][category].items.map((l) => l.description).join(words.pick_words.wall.join)
      }
      if (wall !== undefined) out[house] = fill(words.pick_words.costedAs, { pick: describePick(category, pick, words), wall })
    }
    return out
  }

  // Whether an own price feeds a house's figures in a category; `part` names which part (material or labour) when asked.
  const ownIn = (category, house, part) => record.houses[house][category][collection(category)]
    .some((l) => l.unitCost.own !== undefined && (part === undefined || l.unitCost.own.value[part] !== undefined))
  const ownMarks = (categoryIds, part) => Object.fromEntries(HOUSES.map((h) => [h, categoryIds.some((c) => ownIn(c, h, part))]))

  const sameWords = (category, n) => {
    const key = (category === 'aboveGroundWalls' || category === 'belowGradeWalls' ? 'layers' : 'parts') + (n === 1 ? 'One' : '')
    return builtInValue(fill(words.same_words[key], { n }), null, wordsSource(`same_words.${key}`))
  }
  const costedIds = CATEGORIES.filter((c) => record.differences[c] !== null)
  const headline = record.differences.house.display
  const shown = roundToAddUp(costedIds.map((c) => record.differences[c].exact.value), headline.value, unit)
  const shownOf = Object.fromEntries(costedIds.map((c, i) => [c, shown[i]]))
  const absSum = costedIds.reduce((s, c) => s + Math.abs(record.differences[c].exact.value), 0)
  const figureOf = (category) => calculated(shownOf[category], '$', 'M9', [...costedIds.map(exactPath), 'differences.house.display', unitPath])

  const entries = CATEGORIES.map((id) => {
    const { status, reason } = statusOf(id)
    const picked = picks[id] !== null
    const note = notFinished(id) ? builtInValue(fill(words.not_finished_note, { baseline: baselineName }), null, wordsSource('not_finished_note')) : undefined
    if (status !== 'costed') return compact({ id, name: nameOf(id), status, reason, picked, note, bar: false, hollow: false })
    const share = absSum === 0 ? 0 : Math.abs(record.differences[id].exact.value) / absSum
    return {
      ...compact({ id, name: nameOf(id), status, picked, note }),
      figure: figureOf(id),
      ...signed(shownOf[id]),
      share: calculated(share, 'fraction', 'M9', [...costedIds.map(exactPath)]),
      ownPrice: ownMarks([id]),
      bar: share > 0,
      hollow: record.differences[id].exact.value < 0,
    }
  })

  // Heated volume earns points but is not costed: listed, with no figure, in no share, count or sum.
  entries.push({ id: 'heatedVolume', name: nameOf('heatedVolume'), status: 'notCosted', reason: words.not_costed_words.heatedVolume, picked: false, bar: false, hollow: false })

  // Screen order: picked and costed, largest shown figure first (ties: larger exact, then category order);
  // then costed but not picked; then not costed or not applicable; heated volume last.
  const group = (e) => (e.id === 'heatedVolume' ? 3 : e.status !== 'costed' ? 2 : e.picked ? 0 : 1)
  const categories = entries.map((e, order) => ({ e, order }))
    .sort((a, b) => group(a.e) - group(b.e)
      || (group(a.e) === 0 ? Math.abs(b.e.figure.value) - Math.abs(a.e.figure.value) || Math.abs(record.differences[b.e.id].exact.value) - Math.abs(record.differences[a.e.id].exact.value) : 0)
      || a.order - b.order)
    .map(({ e }, i) => ({ ...e, rank: i + 1 }))

  const signWord = signOf(headline.value)

  const detail = {}
  const owned = new Set()
  for (const category of costedIds) {
    const diff = record.differences[category]
    const lines = Object.fromEntries(HOUSES.map((h) => [h, record.houses[h][category][collection(category)]]))
    // The category's difference as its opened view shows it: nearest $50, as M4 does for the headline.
    const figure = calculated(roundForDisplay(diff.exact.value, detailUnit), '$', 'M4', [exactPath(category), detailUnitPath])

    const baselineTotal = calculated(roundForDisplay(record.houses.baseline[category].cost.value, detailUnit), '$', 'M4', [`houses.baseline.${category}.cost`, detailUnitPath])
    const designTotal = calculated(cents(baselineTotal.value + figure.value), '$', 'M9', [`houses.baseline.${category}.cost`, detailUnitPath, exactPath(category)])

    const changed = diff.madeOf.map((row, at) => ({ row, at })).filter(({ row }) => !row.same)
      .sort((a, b) => Math.abs(b.row.difference.value) - Math.abs(a.row.difference.value) || a.at - b.at)
    const rounded = roundToAddUp(changed.map(({ row }) => row.difference.value), figure.value, detailUnit)
    const lineOf = (house, row) => lines[house].find((l) => l.slot === row.slot && (l.instance ?? '') === (row.instance ?? ''))
    const keyOfLine = (l) => (l ? ownPriceKey({ from: l.from.value, item: { context: l.item.value.context } }) : null)
    const madeOf = {
      rows: changed.map(({ row, at }, i) => compact({
        slot: row.slot,
        instance: row.instance,
        description: row.description,
        designDescription: row.design?.description,
        baselineDescription: row.baseline?.description,
        ...rowWords(row, words),
        ...(row.noEstimate && { noEstimate: true }),
        onlyIn: row.design && row.baseline ? null : row.design ? 'design' : 'baseline',
        ...signed(rounded[i]),
        ownPrice: Object.fromEntries(HOUSES.map((h) => [h, lineOf(h, row)?.unitCost.own !== undefined])),
        keys: Object.fromEntries(HOUSES.map((h) => [h, keyOfLine(lineOf(h, row))])),
        unitDifference: calculated(cents(row.unitDifference.value), row.unitDifference.unit, 'M9', [`differences.${category}.madeOf[${at}].unitDifference`]),
        difference: calculated(rounded[i], '$', 'M9', [...changed.map(({ at: k }) => `differences.${category}.madeOf[${k}].difference`), `differences.${category}.exact`, detailUnitPath]),
      })),
      unchanged: diff.madeOf.filter((row) => row.same).map((row) => compact({ slot: row.slot, instance: row.instance, description: row.description })),
    }

    // Neither house has anything to price here (untested airtightness in both): say so, show no pair.
    const nothingPriced = lines.design.length === 0 && lines.baseline.length === 0
    let split
    if (nothingPriced) {
      split = { available: false, reason: words.nothing_priced_words }
    } else if (diff.split.available) {
      const [material, labour] = roundToAddUp([diff.split.material.value, diff.split.labour.value], figure.value, detailUnit)
      const of = [`differences.${category}.split.material`, `differences.${category}.split.labour`, ...figure.of]
      split = {
        available: true, material: calculated(material, '$', 'M9', of), labour: calculated(labour, '$', 'M9', of),
        ownPrice: { material: ownMarks([category], 'material'), labour: ownMarks([category], 'labour') },
        signs: { material: signed(material), labour: signed(labour) },
      }
    } else {
      split = { available: false, reason: words.split_words.noPair }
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
      const usedCents = cents(used.value)
      // A pair of per-unit prices to the cent must add to the total shown: M9 at a cent, from the unrounded parts.
      const pair = (split, total) => (split ? roundToAddUp([split.material.value, split.labour.value], total, 0.01, { grain: 1e-6 }) : null)
      const at2 = (value, unitLabel, of) => calculated(value, unitLabel, 'M9', of)
      const [material, labour] = pair(line.unitCost.split, usedCents) ?? []
      const perInchPair = depth !== undefined && line.unitCost.split
        ? roundToAddUp([line.unitCost.split.material.value / depth, line.unitCost.split.labour.value / depth], cents(used.value / depth), 0.01, { grain: 1e-6 })
        : null
      prices.set(key, compact({
        key,
        option: line.from.value,
        context,
        slot: line.slot,
        instance: line.instance,
        description: line.description,
        houses: [house],
        used: at2(usedCents, used.unit, [`${at}.used`]),
        total: at2(usedCents, used.unit, [`${at}.used`]),
        returned: line.unitCost.returned === null ? null : at2(cents(line.unitCost.returned.value), line.unitCost.returned.unit, [`${at}.returned`]),
        material: material === undefined ? undefined : at2(material, used.unit, [`${at}.split.material`, `${at}.used`]),
        labour: labour === undefined ? undefined : at2(labour, used.unit, [`${at}.split.labour`, `${at}.used`]),
        own: line.unitCost.own,
        ownIgnored: line.unitCost.ownIgnored,
        noEstimate: line.unitCost.noEstimate,
        perInch: depth === undefined ? undefined : {
          depthIn: sent(depth, 'in'),
          used: at2(cents(used.value / depth), `${used.unit}/in`, [`${at}.used`]),
          returned: line.unitCost.returned === null ? null : at2(cents(line.unitCost.returned.value / depth), `${used.unit}/in`, [`${at}.returned`]),
          material: perInchPair && at2(perInchPair[0], `${used.unit}/in`, [`${at}.split.material`, `${at}.used`]),
          labour: perInchPair && at2(perInchPair[1], `${used.unit}/in`, [`${at}.split.labour`, `${at}.used`]),
        },
      }))
    }))

    detail[category] = {
      name: nameOf(category),
      totals: {
        baseline: baselineTotal, design: designTotal, difference: figure, ...signed(figure.value),
        ownPrice: Object.fromEntries(HOUSES.map((h) => [h, lines[h].some((l) => l.unitCost.own !== undefined)])),
      },
      pickDescriptions: pickDescriptions(category),
      costedAs: costedAs(category),
      ...(nothingPriced
        ? { nothingPriced: true, nothingPricedWords: builtInValue(words.nothing_priced_words, null, wordsSource('nothing_priced_words')) }
        : { quantityLine: quantityLine(lines.design, words) }),
      madeOf,
      // What did not change, as one line: a wall is made of layers, any other category of parts.
      ...(madeOf.unchanged.length > 0 && !nothingPriced ? { unchangedWords: sameWords(category, madeOf.unchanged.length) } : {}),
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
      ownPrice: ownMarks(costedIds),
    },
    categories,
    pickedCount: calculated(pickedCosted, 'count', 'M9', ['inputs.designPicks']),
    detail,
    ownPricesInUse: calculated(owned.size, 'count', 'M9', ['inputs.ownPrices']),
  }
}
