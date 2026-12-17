// The costing steps joined end to end, with no waiting in them: prepare (steps 1 to 5) decides what to
// ask the cost system for; calculate (steps 7 to 9) turns its answers into the record of a costed house.
import builtIn from './builtIn.js'
import resolveHouses from './steps/resolveHouses.js'
import pickToWall from './steps/pickToWall.js'
import wallToLayers from './steps/wallToLayers.js'
import layersToItems from './steps/layersToItems.js'
import { resolveHouseDetails, opaqueWallArea } from './steps/quantities.js'
import costWall from './steps/costWall.js'
import difference from './steps/difference.js'
import roundForDisplay from './steps/roundForDisplay.js'
import { storedHouse } from './steps/storedHouse.js'
import categoryItems from './steps/categoryItems.js'
import { applyOwnPrices } from './steps/ownPrices.js'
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

export function prepare({ houseDetails, designPicks, baselineId }) {
  if (!Object.hasOwn(builtIn.baselines, baselineId)) {
    throw new Error(`Unknown baselineId ${JSON.stringify(baselineId)}; valid ids: ${Object.keys(builtIn.baselines).join(', ')}`)
  }
  const details = resolveHouseDetails(houseDetails, builtIn)
  const resolved = resolveHouses({ designPicks, baselineId }, builtIn)
  return {
    baselineId,
    designPick: designPicks?.aboveGroundWalls ?? null,
    details,
    area: opaqueWallArea(details),
    houses: { design: prepareHouse(resolved.design), baseline: prepareHouse(resolved.baseline) },
  }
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

export function calculate(prepared, answers) {
  const { details, area, baselineId } = prepared
  const roundingUnit = builtIn.settings.rounding_unit_dollars
  const m1 = (value, unit, of) => calculated(value, unit, 'M1', of)

  const costed = {}
  const aboveGroundWalls = {}
  const requests = []
  for (const house of HOUSES) {
    const p = prepared.houses[house]
    const answer = answers[house]
    costed[house] = p.layers ? costWall(p.layers, answer.entries, area.opaqueWallSqFt) : { status: 'notCosted' }
    aboveGroundWalls[house] = houseRecord(p, costed[house])
    if (answer?.request) requests.push({ house, category: 'aboveGroundWalls', request: answer.request, response: answer.response })
  }

  const diff = difference(costed.design, costed.baseline, area.opaqueWallSqFt)
  const exact = diff ? calculated(diff.exact, '$', 'M3', [
    'houses.design.aboveGroundWalls.cost', 'houses.baseline.aboveGroundWalls.cost']) : null
  const houseExact = calculated(exact ? exact.value : 0, '$', 'M3', exact ? ['differences.aboveGroundWalls.exact'] : [])
  const display = (figure) => calculated(roundForDisplay(figure.value, roundingUnit), '$', 'M4', ['exact', 'settings.roundingUnitDollars'])

  return {
    schemaVersion: 1,
    inputs: {
      houseDetails: details,
      baseline: {
        id: user(baselineId),
        picks: builtInValue(builtIn.baselines[baselineId], null, builtIn.source('baselines', baselineId)),
      },
      designPicks: user({ aboveGroundWalls: prepared.designPick }),
    },
    quantities: {
      opaqueWallAreaSqFt: m1(area.opaqueWallSqFt, 'sqft', ['storeyWallSqFt', 'rimJoistSqFt', 'openingsSqFt']),
      working: {
        perimeterFt: m1(area.perimeterFt, 'ft', ['footprintLengthFt', 'footprintWidthFt']),
        storeyWallSqFt: m1(area.storeyWallSqFt, 'sqft', ['perimeterFt', 'storeys', 'storeyHeightFt']),
        rimJoistSqFt: m1(area.rimJoistSqFt, 'sqft', ['perimeterFt', 'rimJoistCount', 'rimJoistHeightFt']),
        openingsSqFt: m1(area.openingsSqFt, 'sqft', ['storeyWallSqFt', 'glazingFraction']),
      },
    },
    houses: {
      design: { aboveGroundWalls: aboveGroundWalls.design },
      baseline: { aboveGroundWalls: aboveGroundWalls.baseline },
    },
    requests,
    differences: {
      aboveGroundWalls: diff && { exact, display: display(exact), madeOf: diff.madeOf.map(madeOfRow) },
      house: { exact: houseExact, display: display(houseExact) },
    },
    settings: Object.fromEntries(SETTINGS.map(([name, key, unit]) =>
      [name, builtInValue(builtIn.settings[key], unit, builtIn.source('settings', key))])),
  }
}

// ---- Every category, per house (cost tab design 5.3 to 5.7) -------------------------------------------
// Ask and calculate are separate: prepareCategories and categoryRequests decide what to ask the cost
// system for; calculateCategories is pure, from the answers and the builder's own prices, so a change of
// own prices never asks again.

const CATEGORIES = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']
const WATER_HEATER_PART = 'water-heater-parts.'

// A pick as the items step takes it: a baseline's ventilation is resolved for this house.
function resolvedPick(category, pick, { houseType, foundation }) {
  return category === 'ventilation' ? { sre: baselineVentilationSre(pick, houseType, foundation) } : pick
}

function prepareCategoryHouse(category, pick, pickFrom, stored) {
  const made = categoryItems(category, pick, stored, builtIn)
  const base = { pick, pickFrom }
  if (made.status !== 'ok') return { ...base, status: made.status, reason: made.reason }
  const items = made.items.map((i) => ({ ...i, part: i.from?.startsWith(WATER_HEATER_PART) || undefined }))
  return { ...base, status: 'ok', items }
}

// { houseDetails, designPicks, baselineId } -> { baselineId, stored, categories: { [category]: { design, baseline } } },
// each house { pick, pickFrom, status: 'ok', items } or { pick, pickFrom, status: 'notApplicable', reason }.
// designPicks holds one pick per card, in the shapes of categoryItems; an unpicked card takes the baseline's.
export function prepareCategories({ houseDetails, designPicks, baselineId }) {
  if (!Object.hasOwn(builtIn.baselines, baselineId)) {
    throw new Error(`Unknown baselineId ${JSON.stringify(baselineId)}; valid ids: ${Object.keys(builtIn.baselines).join(', ')}`)
  }
  const stored = storedHouse(houseDetails, builtIn)
  const where = { houseType: houseDetails.houseType, foundation: stored.foundation }
  const categories = {}
  for (const category of CATEGORIES) {
    const baselinePick = resolvedPick(category, builtIn.baselines[baselineId][category], where)
    const designPick = designPicks?.[category] ?? null
    categories[category] = {
      design: designPick === null
        ? prepareCategoryHouse(category, baselinePick, 'baseline', stored)
        : prepareCategoryHouse(category, designPick, 'user', stored),
      baseline: prepareCategoryHouse(category, baselinePick, 'baseline', stored),
    }
  }
  return { baselineId, stored, categories }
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
