// Items per category (cost tab design 5.3): a card's pick on a stored house -> the items the cost
// system is asked to price for it, each with its quantity (M1, M5, M6, M7). The items come from
// data/cost/taxonomy-lookup.yaml, the below-grade walls from assumed-foundations.yaml and the water
// heater parts from water-heater-parts.yaml; the only rules here are which quantity a takeoff unit
// takes and which house values an item's context takes.
//
// Picks: aboveGroundWalls { kind: 'built', wall } | { kind: 'rsiLevel', rsi }; belowGradeWalls { rsi };
// windowsDoors { u }; airtightness { ach }, ach null for untested; ventilation { sre }; waterHeating
// { type }, a heater key of the lookup ('electricTank', 'dhwElectric|2.35', 'dhwGas|0.92', ...).
import pickToWall from './pickToWall.js'
import wallToLayers from './wallToLayers.js'
import layersToItems from './layersToItems.js'
import { houseQuantities, hrvSizeClass } from './quantities.js'

const wallKind = (wall, wallType) => (wallType === 'wood' ? (wall.assemblyType === 'doubleStud' ? 'doubleStud' : 'singleStud') : wallType)

// The quantity an item is costed for, by its takeoff unit.
function quantityFor(takeoffUnit, q) {
  switch (takeoffUnit) {
    case 'per_sqft_wall': return { quantity: q.opaqueWallSqFt, quantityUnit: 'sqft' }
    case 'per_sqft_basement_wall': return { quantity: q.belowGradeWallSqFt, quantityUnit: 'sqft' }
    case 'per_sqft_window': return { quantity: q.windowAreaSqFt, quantityUnit: 'sqft' }
    case 'per_opening': return { quantity: q.doors, quantityUnit: 'openings' }
    case 'per_dwelling_unit': return { quantity: 1, quantityUnit: 'dwelling units' }
    default: throw new Error(`no quantity for takeoff unit ${JSON.stringify(takeoffUnit)}`)
  }
}

// The values an item's context may take from the stored house.
const HOUSE_VALUES = {
  airflow_ls: (stored, builtIn) => hrvSizeClass(stored.house.bedrooms, builtIn.settings),
  tank_size_gal: (stored) => stored.house.tankSizeGal,
}

// The record path each house value is read from (M7), for the record to cite.
export const HOUSE_CONTEXT_FROM = {
  airflow_ls: 'quantities.working.hrvSizeClassLs',
  tank_size_gal: 'inputs.houseDetails.storedHouse.tankSizeGal',
}

function itemOf(row, stored, builtIn) {
  const context = { ...row.context }
  for (const key of row.house_context ?? []) context[key] = HOUSE_VALUES[key](stored, builtIn)
  const item = { itemId: row.target_id, takeoffUnit: row.takeoff_unit }
  if (Object.keys(context).length > 0) item.context = context
  return item
}

function lookupList(builtIn, category, key) {
  const list = builtIn.taxonomyLookup[category][key]
  if (!list) {
    const valid = Object.keys(builtIn.taxonomyLookup[category]).join(', ')
    throw new Error(`no ${category} option ${JSON.stringify(key)}; valid: ${valid}`)
  }
  return list
}

export default function categoryItems(category, pick, stored, builtIn) {
  const q = houseQuantities(stored, builtIn)
  const withQuantity = (entry) => ({ ...entry, ...quantityFor(entry.item.takeoffUnit, q) })
  // from: the key an own price is filed under (never a list position); source: the YAML row the item was read
  // from; houseContext: the context names taken from the stored house.
  const fromRow = (row, from, source) => withQuantity({
    slot: row.slot, description: row.description, item: itemOf(row, stored, builtIn), from, source,
    ...(row.house_context && { houseContext: row.house_context }),
  })

  switch (category) {
    case 'aboveGroundWalls': {
      if (pick.kind !== 'built' && pick.kind !== 'rsiLevel') throw new Error(`Unknown pick kind ${JSON.stringify(pick.kind)}; use "built" or "rsiLevel"`)
      const { wall, assumedWall } = pickToWall(pick, builtIn)
      const made = wallToLayers(wall, builtIn, { assumed: pick.kind === 'rsiLevel' })
      if (made.status !== 'ok') return { ...made, wallInfo: { assumedWall } }
      const wallInfo = { assumedWall, wallType: wallKind(wall, made.wallType), hasServiceWall: made.hasServiceWall }
      const costed = layersToItems(made.layers, builtIn)
      if (costed.status !== 'ok') return { ...costed, wallInfo }
      return {
        status: 'ok',
        // wallInfo and layers are what the above-ground record is drawn from; the items are what is asked.
        wallInfo: { ...wallInfo, layers: costed.layers },
        items: costed.layers.map((l) => withQuantity({
          slot: l.slot, instance: l.instance, description: l.description, item: l.item,
          from: `aboveGroundWalls.${l.lookup.section}.${l.lookup.key}`,
        })),
      }
    }
    case 'belowGradeWalls': {
      if (stored.foundation !== 'basement') return { status: 'notApplicable', reason: builtIn.displayWords.pick_words.noBelowGrade[stored.foundation] }
      const wall = builtIn.assumedFoundations.find((w) => w.rsiLevel === pick.rsi)
      if (!wall) {
        const levels = builtIn.assumedFoundations.map((w) => w.rsiLevel).join(', ')
        throw new Error(`no belowGradeWalls option ${JSON.stringify(pick.rsi)}; valid: ${levels}`)
      }
      return {
        status: 'ok',
        items: wall.layers.map(({ slot, key }) => {
          const row = builtIn.taxonomyLookup.belowGradeWalls[key]
          return withQuantity({ slot, description: row.description, item: itemOf(row, stored, builtIn), from: `belowGradeWalls.${key}` })
        }),
      }
    }
    case 'windowsDoors':
    case 'airtightness':
    case 'ventilation': {
      const value = { windowsDoors: pick.u, airtightness: pick.ach, ventilation: pick.sre }[category]
      const key = value === null ? 'untested' : String(value)
      return {
        status: 'ok',
        items: lookupList(builtIn, category, key).map((row, i) => fromRow(row, `${category}.${key}.${row.slot}`, builtIn.source('taxonomy-lookup', `${category}.${key}[${i}]`))),
      }
    }
    case 'waterHeating': {
      const heater = lookupList(builtIn, 'waterHeating', pick.type)
        .map((row, i) => fromRow(row, `waterHeating.${pick.type}.${row.slot}`, builtIn.source('taxonomy-lookup', `waterHeating.${pick.type}[${i}]`)))
      // A part is filed under the part itself (its slot), so one typed price serves it whichever heater it comes with.
      const parts = builtIn.waterHeaterParts[pick.type]
        .map((row, i) => ({ ...fromRow(row, `water-heater-parts.${row.slot}`, builtIn.source('water-heater-parts', `${pick.type}[${i}]`)), part: true }))
      return { status: 'ok', items: [...heater, ...parts] }
    }
    default:
      throw new Error(`no costed category ${JSON.stringify(category)}; valid: aboveGroundWalls, belowGradeWalls, windowsDoors, airtightness, ventilation, waterHeating`)
  }
}
