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

// The short words of a built single-stud wood wall, one entry per part that is there: the mock-up's
// "2x6 R24 batt + 2 in XPS, OSB, vinyl". undefined for any other wall (and for a material with no short
// words), which then keeps the long words.
function shortWallParts(wall, words) {
  if (wall.wallType !== 'wood' || wall.assemblyType === 'doubleStud' || wall.hasServiceWall || !wall.cavityType) return undefined
  const w = words.short_words.wall
  const cavityMaterial = w.cavity_materials[wall.cavityMaterial]
  const sheathing = w.sheathing[wall.sheathingId]
  const cladding = w.cladding[wall.claddingId]
  if (cavityMaterial === undefined || sheathing === undefined || cladding === undefined) return undefined
  const parts = { cavity: fill(w.cavity, { cavityType: wall.cavityType, cavityMaterial }), sheathing, cladding }
  if (wall.contInsType && wall.contInsThickness && wall.contInsThickness !== 'None') {
    const material = w.continuous_materials[wall.contInsType]
    if (material === undefined) return undefined
    parts.continuous = `${wall.contInsThickness.replace('"', w.inch)} ${material}`
  }
  return parts
}

const readShortWall = (parts, w) => [[parts.cavity, parts.continuous].filter(Boolean).join(w.cavityJoin), parts.sheathing, parts.cladding].join(w.join)

// Both houses' picks in a category as the result rows say them: { design, baseline }. A wall, windows and
// ventilation are short (the baseline says only what differs); every other card keeps describePick's words.
export function describePicks(category, designPick, baselinePick, words) {
  const long = () => ({ design: describePick(category, designPick, words), baseline: describePick(category, baselinePick, words) })
  const s = words.short_words
  if (category === 'windowsDoors') return { design: fill(s.windowsDoors, designPick), baseline: fill(s.windowsDoors, baselinePick) }
  if (category === 'ventilation') {
    const same = designPick.sre === baselinePick.sre
    return { design: fill(s.ventilation, designPick), baseline: fill(same ? s.ventilation : s.ventilationBaseline, baselinePick) }
  }
  if (category !== 'aboveGroundWalls') return long()
  const shortOf = (pick) => (pick.kind === 'built' ? shortWallParts(pick.wall, words) : undefined)
  const d = shortOf(designPick)
  const b = shortOf(baselinePick)
  const w = s.wall
  // A wall picked by RSI level (or a wall with no short words) keeps its long words; the other house may still be short.
  if (!d || !b) return { design: d ? readShortWall(d, w) : long().design, baseline: b ? readShortWall(b, w) : long().baseline }
  const slots = ['cavity', 'continuous', 'sheathing', 'cladding']
  const differing = slots.filter((slot) => d[slot] !== b[slot])
  const design = readShortWall(d, w)
  if (differing.length !== 1) return { design, baseline: readShortWall(b, w) }
  const slot = differing[0]
  return b[slot] === undefined
    ? { design, baseline: fill(w.sameWithout, { part: d[slot] }) }
    : { design, baseline: fill(w.sameWith, { part: b[slot] }) }
}
