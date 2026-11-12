// Step 1: which pick each house has for each card. A design card left unpicked takes the
// baseline's pick, so it adds nothing to the difference.
export default function resolveHouses({ designPicks, baselineId }, builtIn) {
  const baseline = builtIn.baselines[baselineId]
  if (!baseline) throw new Error(`Unknown baseline "${baselineId}"`)
  const baselinePick = baseline.aboveGroundWalls
  const designPick = designPicks?.aboveGroundWalls ?? null
  return {
    design: designPick === null
      ? { pick: baselinePick, pickFrom: 'baseline' }
      : { pick: designPick, pickFrom: 'user' },
    baseline: { pick: baselinePick, pickFrom: 'baseline' },
  }
}
