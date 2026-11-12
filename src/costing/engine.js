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
      value: layer.match, standsInFor: layer.standsInFor, kind: 'builtIn', from: builtIn.source('taxonomy-lookup', `${section}.${key}`),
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
