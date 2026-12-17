// The costing steps joined end to end. costResolvedHouse is the one path: it prepares what to ask for
// (prepareResolved), asks the cost system once per category per house (the only waiting), and calculates
// the record from the answers (buildRecord, no waiting). costHouse (index.js) resolves the five choices
// into a resolved house and calls it; nothing else outside src/costing/ may.
import builtIn from './builtIn.js'
import resolveHouses from './steps/resolveHouses.js'
import { getUnitCosts } from '../costSystem/index.js'
import pickToWall from './steps/pickToWall.js'
import wallToLayers from './steps/wallToLayers.js'
import layersToItems from './steps/layersToItems.js'
import { houseQuantities } from './steps/quantities.js'
import costWall from './steps/costWall.js'
import difference from './steps/difference.js'
import roundForDisplay from './steps/roundForDisplay.js'
import { storedHouse } from './steps/storedHouse.js'
import categoryItems from './steps/categoryItems.js'
import { applyOwnPrices, ownPricesByKey } from './steps/ownPrices.js'
import costCategory from './steps/costCategory.js'
import baselineVentilationSre from './baselineVentilation.js'
import { user, returned, calculated, builtInValue } from './values.js'

const HOUSES = ['design', 'baseline']
const wallKind = (wall, wallType) => (wallType === 'wood' ? (wall.assemblyType === 'doubleStud' ? 'doubleStud' : 'singleStud') : wallType)

// One house's wall: its pick, the wall it stands for, its layers, and the items to ask for, or why
// it cannot be costed.
function prepareHouse({ pick, pickFrom }) {
  if (pick.kind !== 'built' && pick.kind !== 'rsiLevel') throw new Error(`Unknown pick kind ${JSON.stringify(pick.kind)}; use "built" or "rsiLevel"`)
  const { wall, assumedWall } = pickToWall(pick, builtIn)
  const house = { pickFrom, assumedWall }
  const made = wallToLayers(wall, builtIn, { assumed: assumedWall !== false })
  if (made.status !== 'ok') return { ...house, reason: made.reason }
  Object.assign(house, { wallType: wallKind(wall, made.wallType), hasServiceWall: made.hasServiceWall })
  const items = layersToItems(made.layers, builtIn)
  return items.status === 'ok' ? { ...house, layers: items.layers } : { ...house, reason: items.reason }
}

const compact = (object) => Object.fromEntries(Object.entries(object).filter(([, v]) => v !== undefined))

// A made-of row as difference() returns it, without the keys it leaves undefined.
const madeOfRow = (row) => compact({ ...row, design: row.design && compact(row.design), baseline: row.baseline && compact(row.baseline) })

function layerRecord(layer) {
  const { section, key } = layer.lookup
  return compact({
    slot: layer.slot,
    instance: layer.instance,
    description: layer.description,
    addedBy: layer.addedBy,
    item: compact({ itemId: layer.item.itemId, context: layer.item.context, kind: 'sent' }),
    match: compact({
      value: layer.match, kind: 'builtIn', from: builtIn.source('taxonomy-lookup', `aboveGroundWalls.${section}.${key}`),
    }),
    unitCost: returned(layer.unitCost, '$/sqft'),
    entry: layer.entry,
    drawnFrom: layer.drawnFrom,
    cost: calculated(layer.cost, '$', 'M2', ['unitCost', 'opaqueWallAreaSqFt']),
  })
}

function houseRecord(prepared, costed) {
  const { pickFrom, assumedWall, wallType, hasServiceWall, reason } = prepared
  const base = {
    status: costed.status,
    ...(costed.status === 'costed' ? {} : { reason: costed.reason ?? reason }),
    pickFrom,
    wallType: wallType ?? null,
    hasServiceWall: hasServiceWall ?? null,
    assumedWall: assumedWall && { rsiLevel: assumedWall.rsiLevel, from: builtIn.source('assumed-walls', String(assumedWall.rsiLevel)) },
  }
  if (costed.status !== 'costed') return base
  return {
    ...base,
    layers: costed.layers.map(layerRecord),
    unitTotal: calculated(costed.unitTotal, '$/sqft', 'M2', ['layers.unitCost']),
    cost: calculated(costed.cost, '$', 'M2', ['layers.cost']),
  }
}

const SETTINGS = [
  ['region', 'region', null], ['year', 'year', null], ['constructionContext', 'construction_context', null],
  ['wallTakeoffUnit', 'wall_takeoff_unit', null], ['roundingUnitDollars', 'rounding_unit_dollars', '$'],
]

// The wall half of the record: piece 1's layer-level above-ground record, from the wall's answers.
function wallRecord(prepared, answers) {
  const { area } = prepared
  const costed = {}
  const aboveGroundWalls = {}
  for (const house of HOUSES) {
    const p = prepared.walls[house]
    costed[house] = p.layers ? costWall(p.layers, answers[house].entries, area.opaqueWallSqFt) : { status: 'notCosted' }
    aboveGroundWalls[house] = houseRecord(p, costed[house])
  }
  return { costed, aboveGroundWalls, diff: difference(costed.design, costed.baseline, area.opaqueWallSqFt) }
}

const resolvedValues = (resolved) => {
  const { house } = resolved
  const units = { frontageFt: 'ft', depthFt: 'ft', storeyHeightFt: 'ft', rimJoistHeightFt: 'ft', basementWallHeightFt: 'ft', floorAreaSqFt: 'sqft', tankSizeGal: 'gal' }
  return {
    houseType: user(resolved.houseType),
    foundation: user(resolved.foundation),
    windowsFraction: user(resolved.windowsFraction, 'fraction'),
    rimJoistCount: user(resolved.rimJoistCount, 'count'),
    house: Object.fromEntries(Object.entries(house).map(([k, v]) => [k, user(v, units[k] ?? null)])),
  }
}

// prepared (prepareResolved), answers { [category]: { design?, baseline? } } as asked, ownPrices the list
// the caller gave -> the record. Pure: a change of own prices never asks again.
function buildRecord(prepared, answers, ownPrices, designPicks) {
  const { baselineId, area } = prepared
  const roundingUnit = builtIn.settings.rounding_unit_dollars
  const m1 = (value, unit, of) => calculated(value, unit, 'M1', of)

  const wall = wallRecord(prepared, { design: answers.aboveGroundWalls?.design ?? null, baseline: answers.aboveGroundWalls?.baseline ?? null })
  const others = calculateCategories(prepared, answers, ownPricesByKey(ownPrices))

  const houses = { design: { aboveGroundWalls: wall.aboveGroundWalls.design }, baseline: { aboveGroundWalls: wall.aboveGroundWalls.baseline } }
  const exacts = {}
  const differences = {}
  if (wall.diff) {
    exacts.aboveGroundWalls = calculated(wall.diff.exact, '$', 'M3', [
      'houses.design.aboveGroundWalls.cost', 'houses.baseline.aboveGroundWalls.cost'])
  }
  differences.aboveGroundWalls = wall.diff && { exact: exacts.aboveGroundWalls, display: null, madeOf: wall.diff.madeOf.map(madeOfRow) }
  for (const category of CATEGORIES.filter((c) => c !== 'aboveGroundWalls')) {
    const done = others[category]
    houses.design[category] = done.houses.design
    houses.baseline[category] = done.houses.baseline
    differences[category] = null
    if (done.status === 'costed') {
      exacts[category] = calculated(done.houses.design.cost.value - done.houses.baseline.cost.value, '$', 'M3', [
        `houses.design.${category}.cost`, `houses.baseline.${category}.cost`])
      differences[category] = { exact: exacts[category] }
    }
  }
  const display = (figure) => calculated(roundForDisplay(figure.value, roundingUnit), '$', 'M4', ['exact', 'settings.roundingUnitDollars'])
  if (differences.aboveGroundWalls) differences.aboveGroundWalls.display = display(exacts.aboveGroundWalls)
  const total = Object.values(exacts).reduce((sum, e) => sum + e.value, 0)
  const houseExact = calculated(total, '$', 'M3', Object.keys(exacts).map((c) => `differences.${c}.exact`))
  differences.house = { exact: houseExact, display: display(houseExact) }

  const requests = []
  for (const category of CATEGORIES) {
    for (const house of HOUSES) {
      const a = answers[category]?.[house]
      if (a?.request) requests.push({ house, category, request: a.request, response: a.response })
    }
  }

  return {
    schemaVersion: 1,
    inputs: {
      houseDetails: resolvedValues(prepared.resolved),
      baseline: {
        id: user(baselineId),
        picks: builtInValue(builtIn.baselines[baselineId], null, builtIn.source('baselines', baselineId)),
      },
      designPicks: user(Object.fromEntries(CATEGORIES.map((c) => [c, designPicks?.[c] ?? null]))),
      ownPrices: user(ownPrices),
    },
    quantities: {
      opaqueWallAreaSqFt: m1(area.opaqueWallSqFt, 'sqft', ['storeyWallSqFt', 'rimJoistSqFt', 'openingsSqFt']),
      working: {
        perimeterFt: m1(area.perimeterFt, 'ft', ['frontageFt', 'depthFt', 'partyWalls']),
        storeyWallSqFt: m1(area.storeyWallSqFt, 'sqft', ['perimeterFt', 'storeys', 'storeyHeightFt']),
        rimJoistSqFt: m1(area.rimJoistSqFt, 'sqft', ['perimeterFt', 'rimJoistCount', 'rimJoistHeightFt']),
        openingsSqFt: m1(area.openingsSqFt, 'sqft', ['storeyWallSqFt', 'windowsFraction']),
      },
    },
    houses,
    requests,
    differences,
    settings: Object.fromEntries(SETTINGS.map(([name, key, unit]) =>
      [name, builtInValue(builtIn.settings[key], unit, builtIn.source('settings', key))])),
  }
}

// ---- Every category, per house (cost tab design 5.3 to 5.7) -------------------------------------------
// Ask and calculate are separate: prepareCategories and categoryRequests decide what to ask the cost
// system for; calculateCategories is pure, from the answers and the builder's own prices, so a change of
// own prices never asks again.

const CATEGORIES = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']

// A pick as the items step takes it: a baseline's ventilation is resolved for this house.
function resolvedPick(category, pick, { houseType, foundation }) {
  return category === 'ventilation' ? { sre: baselineVentilationSre(pick, houseType, foundation) } : pick
}

function prepareCategoryHouse(category, pick, pickFrom, stored) {
  const made = categoryItems(category, pick, stored, builtIn)
  const base = { pick, pickFrom }
  if (made.status !== 'ok') return { ...base, status: made.status, reason: made.reason }
  return { ...base, status: 'ok', items: made.items }
}

// A resolved house: what storedHouse() returns (house, windowsFraction, foundation, rimJoistCount) and the
// houseType the baseline's ventilation depends on.
// -> { baselineId, resolved, stored (the same), area, walls: { design, baseline }, categories: { [category]: { design, baseline } } },
// each category house { pick, pickFrom, status: 'ok', items } or { pick, pickFrom, status: 'notApplicable', reason }.
// designPicks holds one pick per card, in the shapes of categoryItems; an unpicked card takes the baseline's.
function prepareResolved(resolved, { designPicks, baselineId }) {
  if (!Object.hasOwn(builtIn.baselines, baselineId)) {
    throw new Error(`Unknown baselineId ${JSON.stringify(baselineId)}; valid ids: ${Object.keys(builtIn.baselines).join(', ')}`)
  }
  const picked = resolveHouses({ designPicks, baselineId }, builtIn)
  const walls = { design: prepareHouse(picked.design), baseline: prepareHouse(picked.baseline) }
  const where = { houseType: resolved.houseType, foundation: resolved.foundation }
  const categories = {}
  for (const category of CATEGORIES) {
    const baselinePick = resolvedPick(category, builtIn.baselines[baselineId][category], where)
    const designPick = designPicks?.[category] ?? null
    categories[category] = {
      design: designPick === null
        ? prepareCategoryHouse(category, baselinePick, 'baseline', resolved)
        : prepareCategoryHouse(category, designPick, 'user', resolved),
      baseline: prepareCategoryHouse(category, baselinePick, 'baseline', resolved),
    }
  }
  return {
    baselineId, resolved, stored: resolved, categories,
    area: houseQuantities(resolved, builtIn),
    walls,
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

const unitOf = (i) => i.unitCost.unit
function itemRecord(i) {
  const { unitCost: u } = i
  const ownTyped = u.own !== undefined
  const usedFormula = ownTyped ? user(u.used, unitOf(i)) : returned(u.used, unitOf(i))
  const part = (figure) => (ownTyped ? user(figure, unitOf(i)) : calculated(figure, unitOf(i), 'M8', ['unitCost.returned']))
  return compact({
    slot: i.slot, instance: i.instance, description: i.description,
    item: compact({ itemId: i.item.itemId, context: i.item.context, kind: 'sent' }),
    from: i.from,
    quantity: calculated(i.quantity, i.quantityUnit, 'M1', []),
    unitCost: compact({
      returned: u.returned === null ? null : returned(u.returned, unitOf(i)),
      own: ownTyped ? user(u.own, unitOf(i)) : undefined,
      used: usedFormula,
      split: u.split && { material: part(u.split.material), labour: part(u.split.labour) },
      noEstimate: u.noEstimate,
      ownIgnored: u.ownIgnored,
    }),
    cost: calculated(i.cost, '$', 'M2', ['unitCost.used', 'quantity']),
  })
}

function categoryHouseRecord(prep, answer, ownPrices) {
  const base = { pickFrom: prep.pickFrom, pick: user(prep.pick) }
  if (prep.status !== 'ok') return { houseStatus: prep.status, record: { status: prep.status, reason: prep.reason, ...base } }
  const entries = answer?.entries ?? []
  if (entries.length !== prep.items.length) {
    throw new Error(`${entries.length} answers for ${prep.items.length} items`)
  }
  const costed = costCategory(applyOwnPrices(prep.items.map((i, n) => ({ ...i, entry: entries[n] })), ownPrices))
  if (costed.status !== 'costed') return { houseStatus: 'notCosted', record: { status: 'notCosted', reason: costed.reason, ...base } }
  return {
    houseStatus: 'costed', costed,
    record: {
      status: 'costed', ...base,
      items: costed.items.map(itemRecord),
      cost: calculated(costed.cost, '$', 'M2', ['items.cost']),
      ...(costed.split && {
        split: {
          material: calculated(costed.split.material, '$', 'M8', ['items.unitCost.split', 'items.quantity']),
          labour: calculated(costed.split.labour, '$', 'M8', ['items.unitCost.split', 'items.quantity']),
        },
      }),
    },
  }
}

// A category has a split only when every item in it, in both houses, has one.
function splitStatus(both) {
  const lacking = both.map((h) => h.costed?.items.find((i) => i.unitCost.split === null)).find(Boolean)
  if (!lacking) return { available: true }
  return { available: false, reason: `The cost system gave no material and labour split for ${lacking.description}, and no own price for it has both.` }
}

// prepared (prepareCategories), answers { [category]: { design?, baseline? } } each what getUnitCosts
// resolved to ({ entries }), ownPrices { [ownPriceKey]: { material?, labour?, total? } } ->
// { [category]: { status, reason?, houses: { design, baseline }, split: { available, reason? } } }. Pure.
export function calculateCategories(prepared, answers, ownPrices = {}) {
  const out = {}
  for (const category of CATEGORIES) {
    const results = HOUSES.map((house) => categoryHouseRecord(prepared.categories[category][house], answers?.[category]?.[house], ownPrices))
    const bad = results.find((r) => r.houseStatus === 'notApplicable') ?? results.find((r) => r.houseStatus === 'notCosted')
    out[category] = {
      status: bad ? bad.houseStatus : 'costed',
      ...(bad && { reason: bad.record.reason }),
      houses: { design: results[0].record, baseline: results[1].record },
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
