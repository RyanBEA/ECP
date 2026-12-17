// The SRE a baseline's ventilation pick takes on a house: a mini-home takes miniHome, any other house
// the value for its foundation (onSlab, onCrawlSpace), and sre where the pick names none.
// houseType is 'singleDetached' | 'rowEnd' | 'rowMiddle' | 'miniHome'; foundation 'basement' | 'crawlSpace' | 'slab'.
export default function baselineVentilationSre(pick, houseType, foundation) {
  if (houseType === 'miniHome') return pick.miniHome ?? pick.sre
  const byFoundation = { slab: pick.onSlab, crawlSpace: pick.onCrawlSpace }[foundation]
  return byFoundation ?? pick.sre
}
