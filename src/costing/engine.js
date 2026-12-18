// The costing steps joined end to end. costResolvedHouse is the one path: it prepares what to ask for
// (prepareResolved), asks the cost system once per category per house (the only waiting), and calculates
// the record from the answers (buildRecord, no waiting). costHouse (index.js) resolves the five choices
// into a resolved house and calls it; nothing else outside src/costing/ may.
import builtIn from './builtIn.js'
import { getUnitCosts } from '../costSystem/index.js'
import { houseQuantities, hrvSizeClass } from './steps/quantities.js'
import costWall from './steps/costWall.js'
import difference from './steps/difference.js'
import roundForDisplay from './steps/roundForDisplay.js'
import { storedHouse } from './steps/storedHouse.js'
import categoryItems, { HOUSE_CONTEXT_FROM } from './steps/categoryItems.js'
import { applyOwnPrices, ownPricesByKey } from './steps/ownPrices.js'
import costCategory from './steps/costCategory.js'
import baselineVentilationSre from './baselineVentilation.js'
import itemsDifference from './steps/itemsDifference.js'
import buildDisplay from './steps/display.js'
import { user, sent, returned, calculated, builtInValue } from './values.js'

const HOUSES = ['design', 'baseline']
const compact = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined))

// Where a line (a wall layer or an item) sits in the record, and the record paths its figures are made from.
const COLLECTION = { aboveGroundWalls: 'layers' }
const collectionOf = (category) => COLLECTION[category] ?? 'items'
const lineAt = (house, category, n) => `houses.${house}.${category}.${collectionOf(category)}[${n}]`

// The record path of the quantity an item is costed for, by its takeoff unit; none for a once-per-house item.
const QUANTITY_PATH = {
  per_sqft_wall: ['quantities.opaqueWallAreaSqFt'],
  per_sqft_basement_wall: ['quantities.working.belowGradeWallSqFt'],
  per_sqft_window: ['quantities.working.windowAreaSqFt'],
  per_opening: ['inputs.houseDetails.storedHouse.exteriorDoors'],
  per_dwelling_unit: [],
}

// The formula each takeoff unit's quantity comes from (docs/methodology/cost-layer.md).
const QUANTITY_FORMULA = {
  per_sqft_wall: 'M1', per_sqft_basement_wall: 'M6', per_sqft_window: 'M5', per_opening: 'M5', per_dwelling_unit: 'M7',
}

// The YAML row a line was read from: the item's own source, or, for a wall layer, its key in the lookup.
const sourceOf = (line) => line.source ?? builtIn.source('taxonomy-lookup', line.from)

// One wall layer or one item of another category, in one shape: what it is, how much, its unit cost, its cost.
// line: { slot, instance?, description, addedBy?, item, from, match?, quantity, quantityUnit, entry, cost } with its
// unit cost (applyOwnPrices' result) in `priced`.
function lineRecord(line, house, category, n) {
  const at = lineAt(house, category, n)
  const { itemId, takeoffUnit, context } = line.item
  return compact({
    slot: line.slot,
    instance: line.instance,
    description: line.description,
    addedBy: line.addedBy,
    item: sent(compact({ itemId, takeoffUnit, context })),
    contextFrom: line.houseContext && Object.fromEntries(line.houseContext.map((name) => [name, HOUSE_CONTEXT_FROM[name]])),
    from: builtInValue(line.from, null, sourceOf(line)),
    match: line.match === undefined ? undefined : builtInValue(line.match, null, sourceOf(line)),
    quantity: calculated(line.quantity, line.quantityUnit, QUANTITY_FORMULA[takeoffUnit], QUANTITY_PATH[takeoffUnit] ?? []),
    unitCost: unitCostRecord(line.priced, `${at}.unitCost`),
    entry: returned(line.entry, null),
    drawnFrom: returned(line.entry.resolution_applied, null),
    cost: calculated(line.cost, '$', 'M2', [`${at}.unitCost.used`, `${at}.quantity`]),
  })
}

// A category's material and labour, summed over its lines (M8), when every line has a split.
function splitTotals(costedSplit, house, category, count) {
  if (!costedSplit) return {}
  const of = Array.from({ length: count }, (_, n) => [`${lineAt(house, category, n)}.unitCost.split`, `${lineAt(house, category, n)}.quantity`]).flat()
  return { split: {
    material: calculated(costedSplit.material, '$', 'M8', of),
    labour: calculated(costedSplit.labour, '$', 'M8', of),
  } }
}

function houseRecord(prepared, costed, house) {
  const { pickFrom, wallInfo, reason } = prepared
  const { assumedWall, wallType, hasServiceWall } = wallInfo ?? {}
  const base = {
    status: costed.status,
    ...(costed.status === 'costed' ? {} : { reason: costed.reason ?? reason }),
    pickFrom,
    wallType: wallType ?? null,
    hasServiceWall: hasServiceWall ?? null,
    assumedWall: assumedWall && {
      rsiLevel: assumedWall.rsiLevel,
      from: builtIn.source('assumed-walls', `[${builtIn.assumedWalls.findIndex((w) => w.rsiLevel === assumedWall.rsiLevel)}]`),
    },
  }
  if (costed.status !== 'costed') return base
  const count = costed.layers.length
  const layerPaths = (suffix) => costed.layers.map((_, n) => `${lineAt(house, 'aboveGroundWalls', n)}.${suffix}`)
  const wholeSplit = costed.layers.every((l) => l.priced.split)
    ? { material: costed.layers.reduce((s, l) => s + l.priced.split.material * l.quantity, 0), labour: costed.layers.reduce((s, l) => s + l.priced.split.labour * l.quantity, 0) }
    : null
  return {
    ...base,
    layers: costed.layers.map((l, n) => lineRecord(l, house, 'aboveGroundWalls', n)),
    unitTotal: calculated(costed.unitTotal, '$/sqft', 'M2', layerPaths('unitCost.used')),
    cost: calculated(costed.cost, '$', 'M2', layerPaths('cost')),
    ...splitTotals(wholeSplit, house, 'aboveGroundWalls', count),
  }
}

const SETTINGS = [
  ['region', 'region', null], ['year', 'year', null], ['constructionContext', 'construction_context', null],
  ['wallTakeoffUnit', 'wall_takeoff_unit', null], ['roundingUnitDollars', 'rounding_unit_dollars', '$'], ['detailRoundingUnitDollars', 'detail_rounding_unit_dollars', '$'],
  ['hrvMaxAirflowLsByBedrooms', 'hrv_max_airflow_ls_by_bedrooms', 'L/s'], ['hrvSizeClassesLs', 'hrv_size_classes_ls', 'L/s'],
]

// The wall half of the record: piece 1's layer-level above-ground record, from the wall's answers.
function wallRecord(prepared, answers, ownPriceMap) {
  const { area } = prepared
  const costed = {}
  const aboveGroundWalls = {}
  for (const house of HOUSES) {
    const p = prepared.categories.aboveGroundWalls[house]
    const layers = p.wallInfo?.layers
    if (!layers) {
      costed[house] = { status: 'notCosted' }
    } else {
      const { entries } = answers[house]
      // Own prices first (they replace the returned unit cost of their option, in either house, an option the
      // cost system has no estimate for included), then M2 on the unit cost used.
      const priced = applyOwnPrices(layers.map((l, n) => ({
        ...l, from: `aboveGroundWalls.${l.lookup.section}.${l.lookup.key}`, quantity: area.opaqueWallSqFt, entry: entries[n],
      })), ownPriceMap)
      const used = entries.map((entry, n) => {
        if (priced[n].unitCost.noEstimate) return entry
        const { noEstimate, ...estimated } = entry
        return { ...estimated, amount_overall: priced[n].unitCost.used }
      })
      const wall = costWall(layers, used, area.opaqueWallSqFt)
      costed[house] = wall.status !== 'costed' ? wall : {
        ...wall,
        layers: wall.layers.map((l, n) => ({
          ...l, from: priced[n].from, quantity: area.opaqueWallSqFt, quantityUnit: 'sqft', entry: entries[n], priced: priced[n].unitCost,
        })),
      }
    }
    aboveGroundWalls[house] = houseRecord(p, costed[house], house)
  }
  const diff = difference(costed.design, costed.baseline, area.opaqueWallSqFt)
  return { costed, aboveGroundWalls, diff }
}

const STORED_UNITS = { frontageFt: 'ft', depthFt: 'ft', storeyHeightFt: 'ft', rimJoistHeightFt: 'ft', basementWallHeightFt: 'ft', floorAreaSqFt: 'sqft', tankSizeGal: 'gal' }

// inputs.houseDetails: the five choices (user), when the caller gave them, and the stored house they
// resolve to (built in, from data/cost/house-defaults.yaml). A resolved house passed without choices is
// recorded as built in alone, houseType and foundation each under the stored house's own entry.
function houseDetailsRecord(resolved) {
  const { house, choices } = resolved
  const at = (key) => builtIn.source('house-defaults', key)
  const stored = (key, value, unit = null) => builtInValue(value, unit, at(`houses.${house.id}${key ? `.${key}` : ''}`))
  const here = 'inputs.houseDetails'
  return {
    ...(choices && { choices: Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, user(v)])) }),
    storedHouse: Object.fromEntries(Object.entries(house).map(([k, v]) => [k, stored(k === 'id' ? '' : k, v, STORED_UNITS[k])])),
    areaPerDoorSqFt: builtInValue(builtIn.houseDefaults.areaPerDoorSqFt, 'sqft', at('areaPerDoorSqFt')),
    houseType: choices ? user(resolved.houseType) : stored('houseType', resolved.houseType),
    foundation: choices ? user(resolved.foundation) : stored('foundation', resolved.foundation),
    windowsFraction: builtInValue(resolved.windowsFraction, 'fraction', at(choices ? `windowsFractions.${choices.windowsBand}` : 'windowsFractions')),
    // Storeys are a choice, or, for a resolved house passed without choices, the stored house's floor area over its footprint.
    rimJoistCount: calculated(resolved.rimJoistCount, 'count', 'M1', [
      `${here}.houseType`, `${here}.foundation`,
      ...(choices ? [`${here}.choices.storeys`] : [`${here}.storedHouse.floorAreaSqFt`, `${here}.storedHouse.frontageFt`, `${here}.storedHouse.depthFt`]),
    ]),
  }
}

const lackingReason = (description) => `The cost system gave no material and labour split for ${description}, and no own price for it has both.`

// The made-of rows of one category, as the record shows them: rows (difference() or itemsDifference(), plain
// numbers) joined to the two houses' lines they come from, every number a Value.
function madeOfRecord(rows, category, houses) {
  const lines = (house) => houses[house][category][collectionOf(category)]
  const find = (house, row) => {
    const n = lines(house).findIndex((l) => l.slot === row.slot && (l.instance ?? '') === (row.instance ?? ''))
    return n < 0 ? null : { n, line: lines(house)[n] }
  }
  const sideOf = (found) => found && compact({
    item: found.line.item, description: found.line.description, match: found.line.match, drawnFrom: found.line.drawnFrom, unitCost: found.line.unitCost.used,
  })
  return rows.map((row) => {
    const d = find('design', row)
    const b = find('baseline', row)
    const found = [['design', d], ['baseline', b]].filter(([, f]) => f)
    return compact({
      slot: row.slot,
      instance: row.instance,
      description: (d ?? b).line.description,
      design: sideOf(d),
      baseline: sideOf(b),
      same: row.same,
      ...(found.some(([, f]) => f.line.unitCost.noEstimate) && { noEstimate: true }),
      unitDifference: calculated(row.unitDifference, (d ?? b).line.unitCost.used.unit, 'M3', found.map(([h, f]) => `${lineAt(h, category, f.n)}.unitCost.used`)),
      difference: calculated(row.difference, '$', 'M3', found.map(([h, f]) => `${lineAt(h, category, f.n)}.cost`)),
    })
  })
}

// A category's material and labour difference (M8, M3): both houses' totals, when each has a split; otherwise why not.
function splitDifference(category, houses) {
  const [design, baseline] = HOUSES.map((h) => houses[h][category])
  if (design.split && baseline.split) {
    const part = (name) => calculated(design.split[name].value - baseline.split[name].value, '$', 'M3', [
      `houses.design.${category}.split.${name}`, `houses.baseline.${category}.split.${name}`])
    return { available: true, material: part('material'), labour: part('labour') }
  }
  const lacking = [design, baseline].flatMap((h) => h[collectionOf(category)]).find((l) => l.unitCost.split === null)
  return { available: false, reason: lackingReason(lacking.description) }
}

// prepared (prepareResolved), answers { [category]: { design?, baseline? } } as asked, ownPrices the list
// the caller gave -> the record. Pure: a change of own prices never asks again.
function buildRecord(prepared, answers, ownPrices, designPicks) {
  const { baselineId, area } = prepared
  const roundingUnit = builtIn.settings.rounding_unit_dollars
  const m1 = (value, unit, of) => calculated(value, unit, 'M1', of)

  const ownPriceMap = ownPricesByKey(ownPrices)
  // Above-ground walls are costed layer by layer (wallRecord); every other category item by item (calculateCategories).
  const wall = wallRecord(prepared, { design: answers.aboveGroundWalls?.design, baseline: answers.aboveGroundWalls?.baseline }, ownPriceMap)
  const others = calculateCategories(prepared, answers, ownPriceMap)

  const houses = { design: { aboveGroundWalls: wall.aboveGroundWalls.design }, baseline: { aboveGroundWalls: wall.aboveGroundWalls.baseline } }
  for (const category of ITEM_CATEGORIES) {
    houses.design[category] = others[category].houses.design
    houses.baseline[category] = others[category].houses.baseline
  }
  const exacts = {}
  const differences = {}
  const exactOf = (category, value) => calculated(value, '$', 'M3', [`houses.design.${category}.cost`, `houses.baseline.${category}.cost`])
  for (const category of CATEGORIES) {
    differences[category] = null
    const diff = category === 'aboveGroundWalls' ? wall.diff : (others[category].status === 'costed' ? itemsDifference(others[category].costed.design, others[category].costed.baseline) : null)
    if (!diff) continue
    exacts[category] = exactOf(category, diff.exact)
    differences[category] = {
      exact: exacts[category],
      ...(category === 'aboveGroundWalls' && { display: null }),
      madeOf: madeOfRecord(diff.madeOf, category, houses),
      split: splitDifference(category, houses),
    }
  }
  const display = (figure) => calculated(roundForDisplay(figure.value, roundingUnit), '$', 'M4', ['differences.house.exact', 'settings.roundingUnitDollars'])
  const total = Object.values(exacts).reduce((sum, e) => sum + e.value, 0)
  const houseExact = calculated(total, '$', 'M3', Object.keys(exacts).map((c) => `differences.${c}.exact`))
  differences.house = { exact: houseExact, display: display(houseExact) }
  if (differences.aboveGroundWalls) {
    differences.aboveGroundWalls.display = calculated(roundForDisplay(exacts.aboveGroundWalls.value, roundingUnit), '$', 'M4', ['differences.aboveGroundWalls.exact', 'settings.roundingUnitDollars'])
  }

  const requests = []
  for (const category of CATEGORIES) {
    for (const house of HOUSES) {
      const a = answers[category]?.[house]
      if (a?.request) requests.push({ house, category, request: a.request, response: a.response })
    }
  }

  const record = {
    schemaVersion: 1,
    inputs: {
      houseDetails: houseDetailsRecord(prepared.resolved),
      baseline: {
        id: user(baselineId),
        picks: builtInValue(builtIn.baselines[baselineId], null, builtIn.source('baselines', baselineId)),
      },
      designPicks: user(Object.fromEntries(CATEGORIES.map((c) => [c, designPicks?.[c] ?? null]))),
      ownPrices: user(ownPrices),
    },
    quantities: {
      opaqueWallAreaSqFt: m1(area.opaqueWallSqFt, 'sqft', ['quantities.working.storeyWallSqFt', 'quantities.working.rimJoistSqFt', 'quantities.working.openingsSqFt']),
      working: {
        perimeterFt: m1(area.perimeterFt, 'ft', ['inputs.houseDetails.storedHouse.frontageFt', 'inputs.houseDetails.storedHouse.depthFt', 'inputs.houseDetails.storedHouse.partyWalls']),
        storeyWallSqFt: m1(area.storeyWallSqFt, 'sqft', ['quantities.working.perimeterFt', 'inputs.houseDetails.storedHouse.floorAreaSqFt', 'inputs.houseDetails.storedHouse.frontageFt', 'inputs.houseDetails.storedHouse.depthFt', 'inputs.houseDetails.storedHouse.storeyHeightFt']),
        rimJoistSqFt: m1(area.rimJoistSqFt, 'sqft', ['quantities.working.perimeterFt', 'inputs.houseDetails.rimJoistCount', 'inputs.houseDetails.storedHouse.rimJoistHeightFt']),
        openingsSqFt: m1(area.openingsSqFt, 'sqft', ['quantities.working.storeyWallSqFt', 'inputs.houseDetails.windowsFraction']),
        windowAreaSqFt: calculated(area.windowAreaSqFt, 'sqft', 'M5', ['quantities.working.openingsSqFt', 'quantities.working.doorAreaSqFt']),
        doorAreaSqFt: calculated(area.doorAreaSqFt, 'sqft', 'M5', ['inputs.houseDetails.storedHouse.exteriorDoors', 'inputs.houseDetails.areaPerDoorSqFt']),
        ...(area.belowGradeWallSqFt !== null && {
          belowGradeWallSqFt: calculated(area.belowGradeWallSqFt, 'sqft', 'M6', ['quantities.working.perimeterFt', 'inputs.houseDetails.storedHouse.basementWallHeightFt']),
        }),
        hrvSizeClassLs: calculated(hrvSizeClass(prepared.resolved.house.bedrooms, builtIn.settings), 'L/s', 'M7', [
          'inputs.houseDetails.storedHouse.bedrooms', 'settings.hrvMaxAirflowLsByBedrooms', 'settings.hrvSizeClassesLs']),
      },
    },
    houses,
    requests,
    differences,
    settings: Object.fromEntries(SETTINGS.map(([name, key, unit]) =>
      [name, builtInValue(builtIn.settings[key], unit, builtIn.source('settings', key))])),
  }
  return { ...record, display: buildDisplay(record, builtIn.displayWords, { walls: builtIn.assumedWalls }) }
}

// ---- Every category, per house (cost tab design 5.3 to 5.7) -------------------------------------------
// Ask and calculate are separate: prepareCategories and categoryRequests decide what to ask the cost
// system for; calculateCategories is pure, from the answers and the builder's own prices, so a change of
// own prices never asks again.

const CATEGORIES = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']
// The categories costed item by item; above-ground walls are costed by wallRecord.
const ITEM_CATEGORIES = CATEGORIES.filter((c) => c !== 'aboveGroundWalls')

// A pick as the items step takes it: a baseline's ventilation is resolved for this house.
function resolvedPick(category, pick, { houseType, foundation }) {
  return category === 'ventilation' ? { sre: baselineVentilationSre(pick, houseType, foundation) } : pick
}

function prepareCategoryHouse(category, pick, pickFrom, stored) {
  const made = categoryItems(category, pick, stored, builtIn)
  const base = { pick, pickFrom, ...(made.wallInfo && { wallInfo: made.wallInfo }) }
  if (made.status !== 'ok') return { ...base, status: made.status, reason: made.reason }
  return { ...base, status: 'ok', items: made.items }
}

// A resolved house: what storedHouse() returns (house, windowsFraction, foundation, rimJoistCount) and the
// houseType the baseline's ventilation depends on; `choices` (the five choices) when the caller has them, for the record.
// -> { baselineId, resolved, area, categories: { [category]: { design, baseline } } },
// each category house { pick, pickFrom, status: 'ok', items } or { pick, pickFrom, status: 'notApplicable', reason }.
// designPicks holds one pick per card, in the shapes of categoryItems; an unpicked card takes the baseline's.
function prepareResolved(resolved, { designPicks, baselineId }) {
  if (!Object.hasOwn(builtIn.baselines, baselineId)) {
    throw new Error(`Unknown baselineId ${JSON.stringify(baselineId)}; valid ids: ${Object.keys(builtIn.baselines).join(', ')}`)
  }
  const where = { houseType: resolved.houseType, foundation: resolved.foundation }
  const categories = {}
  for (const category of CATEGORIES) {
    const baselinePick = resolvedPick(category, builtIn.baselines[baselineId][category], where)
    // A wall the wall builder has not finished ({ kind: 'notFinished' }) is unpicked: the baseline's pick (ADR 0006).
    const designPick = designPicks?.[category]?.kind === 'notFinished' ? null : designPicks?.[category] ?? null
    categories[category] = {
      design: designPick === null
        ? prepareCategoryHouse(category, baselinePick, 'baseline', resolved)
        : prepareCategoryHouse(category, designPick, 'user', resolved),
      baseline: prepareCategoryHouse(category, baselinePick, 'baseline', resolved),
    }
  }
  return {
    baselineId, resolved, categories,
    area: houseQuantities(resolved, builtIn),
  }
}

// { houseDetails, designPicks, baselineId } -> the same, for the house the choices name.
export function prepareCategories({ houseDetails, designPicks, baselineId }) {
  return prepareResolved({ ...storedHouse(houseDetails, builtIn), houseType: houseDetails.houseType }, { designPicks, baselineId })
}

// The requests to make: one per category per house that has items to price, as [{ category, house, items }],
// items being what getUnitCosts takes. A category that is not applicable, or has no items, makes none.
export function categoryRequests(prepared) {
  const requests = []
  for (const category of CATEGORIES) {
    for (const house of HOUSES) {
      const { status, items } = prepared.categories[category][house]
      if (status === 'ok' && items.length > 0) requests.push({ category, house, items: items.map((i) => i.item) })
    }
  }
  return requests
}

// A unit cost as the record shows it (applyOwnPrices' result): the returned figure, the own price when one
// was typed, the figure used, and its material and labour split. at: the record path of this unit cost.
function unitCostRecord(u, at) {
  const ownTyped = u.own !== undefined
  const usedFormula = ownTyped ? user(u.used, u.unit) : returned(u.used, u.unit)
  const part = (figure) => (ownTyped ? user(figure, u.unit) : calculated(figure, u.unit, 'M8', [`${at}.returned`]))
  return compact({
    returned: u.returned === null ? null : returned(u.returned, u.unit),
    own: ownTyped ? user(u.own, u.unit) : undefined,
    used: usedFormula,
    split: u.split && { material: part(u.split.material), labour: part(u.split.labour) },
    noEstimate: u.noEstimate,
    ownIgnored: u.ownIgnored,
  })
}

function categoryHouseRecord(category, house, prep, answer, ownPrices) {
  const base = { pickFrom: prep.pickFrom, pick: user(prep.pick) }
  if (prep.status !== 'ok') return { houseStatus: prep.status, record: { status: prep.status, reason: prep.reason, ...base } }
  const entries = answer?.entries ?? []
  if (entries.length !== prep.items.length) {
    throw new Error(`${entries.length} answers for ${prep.items.length} items`)
  }
  const costed = costCategory(applyOwnPrices(prep.items.map((i, n) => ({ ...i, entry: entries[n] })), ownPrices))
  if (costed.status !== 'costed') return { houseStatus: 'notCosted', record: { status: 'notCosted', reason: costed.reason, ...base } }
  const items = costed.items.map((i) => ({ ...i, priced: i.unitCost }))
  return {
    houseStatus: 'costed', costed,
    record: {
      status: 'costed', ...base,
      items: items.map((i, n) => lineRecord(i, house, category, n)),
      cost: calculated(costed.cost, '$', 'M2', items.map((_, n) => `${lineAt(house, category, n)}.cost`)),
      ...splitTotals(costed.split, house, category, items.length),
    },
  }
}

// A category has a split only when every item in it, in both houses, has one.
function splitStatus(both) {
  const lacking = both.map((h) => h.costed?.items.find((i) => i.unitCost.split === null)).find(Boolean)
  if (!lacking) return { available: true }
  return { available: false, reason: lackingReason(lacking.description) }
}

// prepared (prepareCategories), answers { [category]: { design?, baseline? } } each what getUnitCosts
// resolved to ({ entries }), ownPrices { [ownPriceKey]: { material?, labour?, total?, unit? } } ->
// { [category]: { status, reason?, houses: { design, baseline }, split: { available, reason? } } } for every
// category but above-ground walls, which wallRecord costs. Pure.
export function calculateCategories(prepared, answers, ownPrices = {}) {
  const out = {}
  for (const category of ITEM_CATEGORIES) {
    const results = HOUSES.map((house) => categoryHouseRecord(category, house, prepared.categories[category][house], answers?.[category]?.[house], ownPrices))
    const bad = results.find((r) => r.houseStatus === 'notApplicable') ?? results.find((r) => r.houseStatus === 'notCosted')
    out[category] = {
      status: bad ? bad.houseStatus : 'costed',
      ...(bad && { reason: bad.record.reason }),
      houses: { design: results[0].record, baseline: results[1].record },
      costed: { design: results[0].costed, baseline: results[1].costed },
      ...(!bad && { split: splitStatus(results) }),
    }
  }
  return out
}

// resolved: a stored house as storedHouse() returns it, plus its houseType. -> Promise<record>. Asks the cost
// system once per category per house that has items to price; rejects without a partial record if it cannot.
export async function costResolvedHouse(resolved, { designPicks, baselineId, ownPrices = [] }) {
  const prepared = prepareResolved(resolved, { designPicks, baselineId })
  const answers = {}
  for (const { category, house, items } of categoryRequests(prepared)) {
    answers[category] ??= {}
    answers[category][house] = await getUnitCosts(items)
  }
  return buildRecord(prepared, answers, ownPrices, designPicks)
}
