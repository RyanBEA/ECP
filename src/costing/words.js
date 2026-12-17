// Words for the Cost tab that exist before a figure does: what a baseline contains, and the house's
// answers in a line. Words only, never figures. Every string is in data/cost/display-words.yaml.
import builtIn from './builtIn.js'
import baselineVentilationSre from './baselineVentilation.js'
import { describePick, fill } from './steps/pickWords.js'

const CATEGORIES = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']

// A mini-home always sits on a crawl space, so its foundation is known once its type is.
const foundationOf = ({ houseType, foundation }) => foundation ?? (houseType === 'miniHome' ? 'crawlSpace' : undefined)

function ventilationLine(pick, partial, foundation, words) {
  const p = words.pick_words
  if (partial.houseType === 'miniHome' || foundation !== undefined) {
    const sre = baselineVentilationSre(pick, partial.houseType, foundation)
    return { description: fill(p.ventilation, { sre }) }
  }
  // Foundation unanswered: the values the foundations take beyond the plain one, grouped by value.
  const bySre = new Map()
  for (const [key, foundationId] of [['onSlab', 'slab'], ['onCrawlSpace', 'crawlSpace']]) {
    if (pick[key] === undefined || pick[key] === pick.sre) continue
    bySre.set(pick[key], [...(bySre.get(pick[key]) ?? []), words.foundation_words[foundationId]])
  }
  if (bySre.size === 0) return { description: fill(p.ventilation, pick) }
  const variants = [...bySre].map(([sre, names]) => fill(p.ventilationVariant, { sre, foundations: names.join(p.foundationJoin) }))
  return {
    description: fill(p.ventilationByFoundation, { sre: pick.sre, variants: variants.join(p.ventilationVariantJoin) }),
    dependsOn: 'foundation',
  }
}

// baselineContents(baselineId, partialHouseDetails) -> [{ category, description, dependsOn? }]: what the
// baseline house contains, one line per costed card. partialHouseDetails may leave any choice out; a line
// that depends on a missing one says so with dependsOn.
export function baselineContents(baselineId, partialHouseDetails = {}) {
  if (!Object.hasOwn(builtIn.baselines, baselineId)) {
    throw new Error(`Unknown baselineId ${JSON.stringify(baselineId)}; valid ids: ${Object.keys(builtIn.baselines).join(', ')}`)
  }
  const words = builtIn.displayWords
  const picks = builtIn.baselines[baselineId]
  const foundation = foundationOf(partialHouseDetails)
  return CATEGORIES.map((category) => {
    const pick = picks[category]
    if (category === 'ventilation') return { category, ...ventilationLine(pick, partialHouseDetails, foundation, words) }
    if (category === 'belowGradeWalls') {
      const description = describePick(category, pick, words)
      if (foundation === undefined) return { category, description: fill(words.pick_words.belowGradeByFoundation, { description }), dependsOn: 'foundation' }
      return { category, description: foundation === 'basement' ? description : words.pick_words.noBelowGrade[foundation] }
    }
    return { category, description: describePick(category, pick, words) }
  })
}

// houseSummary(houseDetails) -> "Single detached · 2 storeys · under 2,000 sq ft · typical windows · basement"
export function houseSummary({ houseType, storeys, sizeBand, windowsBand, foundation }) {
  const w = builtIn.displayWords.house_words
  const storeysWords = storeys === 1 ? w.storeys.one : fill(w.storeys.other, { n: storeys })
  const word = (map, key, field) => {
    if (!Object.hasOwn(map, key)) throw new Error(`houseSummary: no words for ${field} ${JSON.stringify(key)}; valid: ${Object.keys(map).join(', ')}`)
    return map[key]
  }
  // A mini-home's one size is not a choice, so its size band has no words and is left out of the summary.
  const size = sizeBand === 'miniHome' ? [] : [word(w.size_band, sizeBand, 'sizeBand')]
  return [
    word(w.house_type, houseType, 'houseType'),
    storeysWords,
    ...size,
    word(w.windows_band, windowsBand, 'windowsBand'),
    word(builtIn.displayWords.foundation_words, foundation, 'foundation'),
  ].join(w.separator)
}
