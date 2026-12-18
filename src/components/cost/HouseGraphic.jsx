import React from 'react'
import { houseDescription } from '../../costing/index.js'
import { HOUSE_FIELDS } from '../../costTab/houseAnswers'

// The house drawn from the answers: plain filled shapes, no outlines, every colour a theme token (App.css, --house-*).
// Only answered parts are drawn: before Type is answered only the ground line shows (the mock-up's design notes);
// windows, foundation, neighbours and heat pump appear when they are answered. answers: the Cost tab's answers.
// Every house shares one viewBox so houses compare in size.
const W = 200, H = 112, G = 82   // G: the ground line, the same for every house
const STOREY = 26
const NEIGHBOUR = 30
const DEPTH = { basement: 26, crawlSpace: 10, slab: 0 }

const r = (n) => Math.round(n * 100) / 100
const Rect = ({ x, y, width, height, cls, part, rx }) => (
  <rect x={r(x)} y={r(y)} width={r(width)} height={r(height)} className={cls} data-part={part} rx={rx} />
)

// What the house is, in words, for a screen reader. The five answers together are houseDescription's; part answers are
// said one by one. No costing figure is ever in it.
const PART_WORDS = {
  houseType: { singleDetached: 'single detached', rowEnd: 'row end', rowMiddle: 'row middle', miniHome: 'mini-home' },
  storeys: { 1: '1 storey', 2: '2 storeys' },
  sizeBand: { under2000: 'under 2,000 sq ft', atLeast2000: '2,000 sq ft or more' },
  windowsBand: { fewer: 'fewer windows', typical: 'typical windows', more: 'more windows' },
  foundation: { basement: 'basement', crawlSpace: 'crawl space', slab: 'slab' },
}
export function houseWords(answers) {
  const full = HOUSE_FIELDS.every((f) => answers[f] !== undefined)
  let said
  if (full) said = houseDescription(Object.fromEntries(HOUSE_FIELDS.map((f) => [f, answers[f]])))
  else {
    const parts = HOUSE_FIELDS.filter((f) => answers[f] !== undefined && PART_WORDS[f][answers[f]]).map((f) => PART_WORDS[f][answers[f]])
    said = parts.join(' · ')
  }
  const pump = answers.heatPump === 'yes' ? ', with a heat pump' : ''
  return said ? `Your house: ${said}${pump}` : `Your house: not answered yet${pump}`
}

export default function HouseGraphic({ answers = {}, small = false }) {
  const { houseType, windowsBand, foundation, heatPump } = answers
  const mini = houseType === 'miniHome'
  const storeys = mini ? 1 : answers.storeys === 2 ? 2 : 1
  const big = !mini && answers.sizeBand === 'atLeast2000'
  const depth = mini || foundation === undefined ? 0 : DEPTH[foundation] ?? 0

  const w = mini ? 148 : big ? 108 : 80
  const wallH = mini ? 24 : STOREY * storeys
  const skirt = mini ? 7 : 0
  const hx = (W - w) / 2
  const base = G - skirt
  const eave = base - wallH
  const overhang = mini ? 3 : 5
  const rise = mini ? 6 : Math.round((w / 2 + overhang) * 0.42)
  const cx = hx + w / 2

  // Windows: Fewer one per floor (the door takes the left quarter of the ground floor), Typical a pair, More a bigger pair.
  const bigWin = windowsBand === 'more'
  const fewer = windowsBand === 'fewer'
  let ww, wh, upperCols, groundCols
  if (mini) {
    ww = bigWin ? 18 : 12
    wh = bigWin ? 11 : 9
    groundCols = fewer ? [-w / 4, w / 4] : [-50, -22, 22, 50]
    upperCols = groundCols
  } else {
    ww = (bigWin ? 16 : 9) * (w / 80)
    wh = bigWin ? 12 : 10
    const quarter = w / 4
    upperCols = fewer ? [0] : [-quarter, quarter]
    groundCols = fewer ? [quarter] : [-quarter, quarter]
  }
  const windows = []
  if (windowsBand !== undefined) {
    for (let f = 0; f < storeys; f++) {
      const top = eave + f * (wallH / storeys)
      const y = mini ? top + (wallH - wh) / 2 : top + STOREY - 11 - wh
      for (const off of f === storeys - 1 ? groundCols : upperCols) windows.push([cx + off - ww / 2, y])
    }
  }

  const doorW = 8, doorH = mini ? 16 : 15
  const doorX = cx + (!mini && fewer ? -w / 4 : 0) - doorW / 2

  const neighbour = (side) => {
    const x = side < 0 ? hx - NEIGHBOUR : hx + w
    return (
      <g key={side} data-part="neighbour">
        {depth > 0 && <Rect x={x} y={G} width={NEIGHBOUR} height={depth} cls="hg-neighbour-below" />}
        <Rect x={x} y={eave} width={NEIGHBOUR} height={G - eave} cls="hg-neighbour" />
      </g>
    )
  }

  // The heat pump stands beside the house on the right; in a row middle, where both sides are neighbours, at the right party wall.
  let pumpX = hx + w + 6
  if (heatPump === 'yes' && houseType === 'rowMiddle') {
    const winRight = windows.length ? cx + Math.max(...groundCols) + ww / 2 : hx + w - 12
    pumpX = Math.max(hx + w - 12, winRight + 2.5)
  }
  const pumpW = 19, pumpH = 14, pumpY = G - pumpH, fanR = 4.4
  const fanX = pumpX + pumpW / 2, fanY = pumpY + pumpH / 2

  const drawn = houseType !== undefined
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={houseWords(answers)} className={`house-graphic${small ? ' house-graphic-small' : ''}`}>
      <rect x="0" y={G} width={W} height="1" className="hg-ground" />
      {drawn && <>
      {(houseType === 'rowEnd' || houseType === 'rowMiddle') && neighbour(-1)}
      {houseType === 'rowMiddle' && neighbour(1)}
      {foundation === 'basement' || foundation === 'crawlSpace'
        ? (!mini && <Rect x={hx} y={G - 0.5} width={w} height={depth + 0.5} cls="hg-below" part="foundation" />)
        : foundation === 'slab' && <Rect x={hx - 2} y={G - 0.5} width={w + 4} height={4} cls="hg-slab" part="foundation" />}
      {mini && <Rect x={hx + 4} y={base - 0.5} width={w - 8} height={skirt + 0.5} cls="hg-below" part="foundation" />}
      <Rect x={hx} y={eave} width={w} height={wallH} cls="hg-ground-floor" part="walls" />
      {storeys === 2 && <Rect x={hx} y={eave} width={w} height={STOREY} cls="hg-upper" part="upper-storey" />}
      <polygon points={[[hx - overhang, eave + 0.5], [hx + w / 2, eave - rise], [hx + w + overhang, eave + 0.5]].map(([x, y]) => `${r(x)},${r(y)}`).join(' ')} className="hg-roof" data-part="roof" />
      <Rect x={doorX} y={base - doorH} width={doorW} height={doorH} cls="hg-door" part="door" />
      {windows.map(([x, y]) => <Rect key={`${x}-${y}`} x={x} y={y} width={ww} height={wh} cls="hg-window" part="windows" />)}
      {heatPump === 'yes' && (
        <g data-part="heat-pump">
          <Rect x={pumpX} y={pumpY} width={pumpW} height={pumpH} cls="hg-pump" rx={1.5} />
          <circle cx={r(fanX)} cy={r(fanY)} r={fanR} className="hg-fan" />
        </g>
      )}
      </>}
    </svg>
  )
}
