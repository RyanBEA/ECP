// House details (the five choices) -> the stored house they name (cost tab design 5.2),
// the windows band's fraction, the foundation, and the rim joist count (M1, revised).
// The stored values live in data/cost/house-defaults.yaml; only the counting rule is here.
import { InvalidHouseDetailsError } from '../errors.js'

const HOUSE_TYPES = ['singleDetached', 'rowEnd', 'rowMiddle', 'miniHome']
const STOREYS = [1, 2]
const SIZE_BANDS = ['under2000', 'atLeast2000', 'miniHome']
const WINDOWS_BANDS = ['fewer', 'typical', 'more']
const FOUNDATIONS = ['basement', 'crawlSpace', 'slab']

function need(field, value, valid) {
  if (!valid.includes(value)) {
    throw new InvalidHouseDetailsError(
      `houseDetails.${field} is ${value === undefined ? 'missing' : JSON.stringify(value)}; valid values: ${valid.join(', ')}`)
  }
}

// Rim joists are the outside of a framed floor: one per framed floor assembly.
function rimJoistCount({ houseType, storeys, foundation }) {
  if (houseType === 'miniHome') return 1
  return foundation === 'slab' ? storeys - 1 : storeys
}

export function storedHouse(houseDetails, builtIn) {
  if (houseDetails === null || typeof houseDetails !== 'object' || Array.isArray(houseDetails)) {
    throw new InvalidHouseDetailsError('houseDetails must be an object with houseType, storeys, sizeBand, windowsBand and foundation')
  }
  const { houseType, storeys, sizeBand, windowsBand, foundation } = houseDetails
  need('houseType', houseType, HOUSE_TYPES)
  need('storeys', storeys, STOREYS)
  need('sizeBand', sizeBand, SIZE_BANDS)
  need('windowsBand', windowsBand, WINDOWS_BANDS)
  need('foundation', foundation, FOUNDATIONS)
  const mini = houseType === 'miniHome'
  if (mini) {
    need('storeys', storeys, [1])
    need('sizeBand', sizeBand, ['miniHome'])
    need('foundation', foundation, ['crawlSpace'])
  } else {
    need('sizeBand', sizeBand, ['under2000', 'atLeast2000'])
  }
  const id = mini ? 'miniHome' : `${houseType}.${storeys}.${sizeBand}`
  const house = builtIn.houseDefaults.houses[id]
  return {
    house,
    windowsFraction: builtIn.houseDefaults.windowsFractions[windowsBand],
    foundation,
    rimJoistCount: rimJoistCount(houseDetails),
  }
}
