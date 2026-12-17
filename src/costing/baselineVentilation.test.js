import { describe, it, expect } from 'vitest'
import baselineVentilationSre from './baselineVentilation.js'
import builtIn from './builtIn.js'

describe('baselineVentilationSre', () => {
  const t2 = builtIn.baselines.typicalTier2.ventilation
  it('Typical Tier 2: 65 on a basement, 75 on a slab or crawl space, 65 on a mini-home', () => {
    expect(baselineVentilationSre(t2, 'singleDetached', 'basement')).toBe(65)
    expect(baselineVentilationSre(t2, 'rowEnd', 'slab')).toBe(75)
    expect(baselineVentilationSre(t2, 'rowMiddle', 'crawlSpace')).toBe(75)
    expect(baselineVentilationSre(t2, 'miniHome', 'crawlSpace')).toBe(65)
  })
  it('Code minimum is 60 everywhere', () => {
    const cm = builtIn.baselines.codeMinimum.ventilation
    for (const f of ['basement', 'slab', 'crawlSpace']) expect(baselineVentilationSre(cm, 'singleDetached', f)).toBe(60)
    expect(baselineVentilationSre(cm, 'miniHome', 'crawlSpace')).toBe(60)
  })
})
