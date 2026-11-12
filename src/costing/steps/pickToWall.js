// Step 2: a built wall is used as given; an RSI-level pick is replaced by the wall assumed for
// that level; the level must be one of the assumed walls' numbers exactly.
export default function pickToWall(pick, builtIn) {
  if (pick.kind === 'built') return { wall: pick.wall, assumedWall: false }
  const found = builtIn.assumedWalls.find((w) => w.rsiLevel === pick.rsi)
  if (!found) {
    const levels = builtIn.assumedWalls.map((w) => w.rsiLevel).join(', ')
    throw new Error(`No assumed wall for RSI ${pick.rsi}; valid levels: ${levels}`)
  }
  return { wall: found.wall, assumedWall: { rsiLevel: found.rsiLevel } }
}
