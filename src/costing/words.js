// Words for the Cost tab that exist before a figure does: what a baseline contains, and the house's
// answers in a line. Words only, never figures. Every string is in data/cost/display-words.yaml.
import builtIn from './builtIn.js'
import baselineVentilationSre from './baselineVentilation.js'
import { describePick, fill } from './steps/pickWords.js'

const CATEGORIES = ['aboveGroundWalls', 'belowGradeWalls', 'windowsDoors', 'airtightness', 'ventilation', 'waterHeating']

// A mini-home always sits on a crawl space, so its foundation is known once its type is.
const foundationOf = ({ houseType, foundation }) => foundation ?? (houseType === 'miniHome' ? 'crawlSpace' : undefined)

// The HRV line for what is known of the house. A mini-home always sits on a crawl space and takes its own
// value; the line says what depends on an answer still missing (dependsOn lists those fields).
function ventilationLine(pick, { houseType }, foundation, words) {
  const p = words.pick_words
  const known = houseType !== undefined
  const mini = houseType === 'miniHome'
  if (mini || (foundation !== undefined && known)) return { description: fill(p.ventilation, { sre: baselineVentilationSre(pick, houseType, foundation) }) }

  // A mini-home is possible when the type is unanswered and the foundation is unanswered or a crawl space.
  const miniPossible = !known && (foundation === undefined || foundation === 'crawlSpace')
  const miniSre = miniPossible ? baselineVentilationSre(pick, 'miniHome', 'crawlSpace') : undefined
  const plainSre = baselineVentilationSre(pick, 'singleDetached', foundation ?? 'basement')

  // Other houses: the values the unanswered foundation could take, grouped by value.
  const bySre = new Map()
  if (foundation === undefined) {
    for (const [key, foundationId] of [['onSlab', 'slab'], ['onCrawlSpace', 'crawlSpace']]) {
      if (pick[key] === undefined || pick[key] === pick.sre) continue
      bySre.set(pick[key], [...(bySre.get(pick[key]) ?? []), words.foundation_words[foundationId]])
    }
  }
  const variants = [...bySre].map(([sre, names]) => fill(p.ventilationVariant, { sre, foundations: names.join(p.foundationJoin) }))
  const dependsOn = []
  if (miniPossible && (miniSre !== plainSre || variants.length > 0)) dependsOn.push('houseType')
  if (variants.length > 0) dependsOn.push('foundation')
  if (dependsOn.length === 0) return { description: fill(p.ventilation, { sre: plainSre }) }

  if (miniPossible && miniSre === pick.sre && variants.length > 0) {
    return { description: fill(p.ventilationExceptMiniHome, { sre: pick.sre, variants: variants.join(p.ventilationVariantJoin) }), dependsOn }
  }
  if (miniPossible && miniSre !== plainSre) variants.push(fill(p.ventilationVariant, { sre: miniSre, foundations: p.miniHomeName }))
  return { description: fill(p.ventilationByFoundation, { sre: plainSre, variants: variants.join(p.ventilationVariantJoin) }), dependsOn }
}

// baselineContents(baselineId, partialHouseDetails) -> [{ category, name, description, dependsOn? }]: what the
// baseline house contains, one line per costed card. partialHouseDetails may leave any choice out; a line
// that depends on a missing one lists it in dependsOn (an array of 'houseType' and/or 'foundation').
export function baselineContents(baselineId, partialHouseDetails = {}) {
  if (!Object.hasOwn(builtIn.baselines, baselineId)) {
    throw new Error(`Unknown baselineId ${JSON.stringify(baselineId)}; valid ids: ${Object.keys(builtIn.baselines).join(', ')}`)
  }
  const words = builtIn.displayWords
  const picks = builtIn.baselines[baselineId]
  const foundation = foundationOf(partialHouseDetails)
  return CATEGORIES.map((category) => {
    const pick = picks[category]
    const name = words.category_names[category]
    if (category === 'ventilation') return { category, name, ...ventilationLine(pick, partialHouseDetails, foundation, words) }
    if (category === 'belowGradeWalls') {
      const description = describePick(category, pick, words)
      if (foundation === undefined) {
        const dependsOn = partialHouseDetails.houseType === undefined ? ['houseType', 'foundation'] : ['foundation']
        return { category, name, description: fill(words.pick_words.belowGradeByFoundation, { description }), dependsOn }
      }
      return { category, name, description: foundation === 'basement' ? description : words.pick_words.noBelowGrade[foundation] }
    }
    return { category, name, description: describePick(category, pick, words) }
  })
}

// houseDescription(houseDetails) -> "Single detached · 2 storeys · under 2,000 sq ft · typical windows · basement":
// the five choices in plain words, for the house graphic's screen-reader label.
export function houseDescription({ houseType, storeys, sizeBand, windowsBand, foundation }) {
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

const word = (map, key, field) => {
  if (!Object.hasOwn(map, key)) throw new Error(`houseSummary: no words for ${field} ${JSON.stringify(key)}; valid: ${Object.keys(map).join(', ')}`)
  return map[key]
}

// baselineName(baselineId) -> "Typical Tier 2": how the Cost tab names a baseline before there is a record.
export function baselineName(baselineId) {
  return word(builtIn.displayWords.baseline_names, baselineId, 'baselineId')
}

// houseSummary(houseDetails, { heatPump, baselineName }) -> "Single detached · Two storeys · Under 2,000 sq ft ·
// Typical windows · Basement · No heat pump · Compared with Typical Tier 2": the folded line of the answers.
// heatPump is the answer 'yes' or 'no'; a mini-home leaves out its size.
export function houseSummary({ houseType, storeys, sizeBand, windowsBand, foundation }, { heatPump, baselineName: baseline }) {
  const w = builtIn.displayWords.summary_words
  const size = sizeBand === 'miniHome' ? [] : [word(w.size_band, sizeBand, 'sizeBand')]
  return [
    word(w.house_type, houseType, 'houseType'),
    storeys === 1 ? w.storeys.one : w.storeys.two,
    ...size,
    word(w.windows_band, windowsBand, 'windowsBand'),
    word(w.foundation, foundation, 'foundation'),
    word(w.heat_pump, heatPump === 'yes' ? 'withHeatPump' : 'noHeatPump', 'heatPump'),
    fill(w.compared_with, { baseline }),
  ].join(w.separator)
}
