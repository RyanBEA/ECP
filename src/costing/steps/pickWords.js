// One option of a card in builder words, from data/cost/display-words.yaml (pick_words). Pure: the words
// come in as an argument. Used for what a baseline contains (words.js) and for the record's display.
// pick: aboveGroundWalls { kind: 'built', wall } | { kind: 'rsiLevel', rsi }; belowGradeWalls { rsi };
// windowsDoors { u }; airtightness { ach } (null: untested); ventilation { sre }; waterHeating { type }.

export const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => String(values[key]))

function wallWords(wall, w, kinds = w) {
  const kind = wall.wallType === 'wood' ? `wood_${wall.assemblyType === 'doubleStud' ? 'doubleStud' : 'single'}` : wall.wallType
  const parts = [kinds[kind]]
  if (wall.wallType === 'icf') parts.push(fill(w.icfForm, wall))
  else if (wall.assemblyType === 'doubleStud') parts.push(fill(w.doubleStudFill, wall))
  else if (wall.cavityType) parts.push(fill(w.cavity, wall))
  if (wall.contInsType && wall.contInsThickness && wall.contInsThickness !== 'None') parts.push(fill(w.continuous, wall))
  if (wall.hasServiceWall) parts.push(w.service)
  return parts.join(w.join)
}

// A built wall's words as they read inside a sentence ("costed as: single-stud wood wall, ...").
export const describeWallInSentence = (wall, words) => wallWords(wall, words.pick_words.wall, words.pick_words.costedWall)

export function describePick(category, pick, words) {
  const p = words.pick_words
  switch (category) {
    case 'aboveGroundWalls': return pick.kind === 'built' ? wallWords(pick.wall, p.wall) : fill(p.wall.rsiLevel, { rsi: pick.rsi.toFixed(2) })
    case 'belowGradeWalls': return fill(p.belowGradeWalls, { rsi: pick.rsi.toFixed(2) })
    case 'windowsDoors': return fill(p.windowsDoors, pick)
    case 'airtightness': return pick.ach === null ? p.airtightnessUntested : fill(p.airtightness, pick)
    case 'ventilation': return fill(p.ventilation, pick)
    case 'waterHeating': {
      const [key, value] = pick.type.split('|')
      return fill(p.waterHeating[key], { value })
    }
    default: throw new Error(`no words for category ${JSON.stringify(category)}`)
  }
}
