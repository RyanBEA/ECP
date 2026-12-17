// What the Points tab has picked, as the designPicks costHouse takes (Cost tab design 7.2). Pure: it reads
// the Points tab's own state and its own test of a finished wall, and does no cost arithmetic.
import { categories, calculateWallRsi } from '../data/ecpData'

const optionValue = (categoryId, selections) => {
  const i = selections[categoryId]
  return i === undefined || i === null ? undefined : categories.find((c) => c.id === categoryId).options[i].value
}

// selections: category id -> option index (the Points tab's); wallSelection: the wall builder's state.
// -> { aboveGroundWalls, belowGradeWalls, windowsDoors, airtightness, ventilation, waterHeating }, each null when
// not picked. An above-ground wall is { kind: 'rsiLevel', rsi }, { kind: 'built', wall }, or { kind: 'notFinished' }
// for a built wall the wall builder has no RSI for yet (the Points tab shows it as incomplete).
export function picksFromPoints({ selections, wallSelection }) {
  const wallCategory = categories.find((c) => c.id === 'aboveGroundWalls')
  const { simpleIndex, wallType } = wallSelection ?? {}
  let aboveGroundWalls = null
  if (simpleIndex !== undefined && simpleIndex !== null) {
    aboveGroundWalls = { kind: 'rsiLevel', rsi: wallCategory.options[simpleIndex].value }
  } else if (wallType) {
    aboveGroundWalls = calculateWallRsi(wallSelection) ? { kind: 'built', wall: wallSelection } : { kind: 'notFinished' }
  }

  const pickOf = (categoryId, make) => {
    const value = optionValue(categoryId, selections)
    return value === undefined ? null : make(value)
  }
  const heater = [['dhwElectric'], ['dhwGas']]
    .map(([id]) => pickOf(id, (value) => ({ type: `${id}|${value}` })))
    .find(Boolean) ?? null

  return {
    aboveGroundWalls,
    belowGradeWalls: pickOf('belowGradeWalls', (rsi) => ({ rsi })),
    windowsDoors: pickOf('windowsDoors', (u) => ({ u })),
    airtightness: pickOf('airTightness', (ach) => ({ ach })),
    ventilation: pickOf('hrv', (sre) => ({ sre })),
    waterHeating: heater,
  }
}
