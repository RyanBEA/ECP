// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { mkdtempSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { loadCost } from './loadCost.js'

function tempDirWith(filename, text) {
  const dir = mkdtempSync(join(tmpdir(), 'loadcost-'))
  writeFileSync(join(dir, filename), text)
  return dir
}

describe('layer rules', () => {
  it('rejects an adds that no layer slot can take, naming the rule and value', () => {
    const dir = tempDirWith('layer-rules.yaml',
      'air_barrier:\n  adds: airBarrier\n  description: air barrier\n  applies_to: [wood]\n  when: always\n')
    expect(() => loadCost(dir)).toThrow(/layer-rules\.yaml.*air_barrier\.adds.*airBarrier/)
  })

  it('rejects a rule with no description', () => {
    const dir = tempDirWith('layer-rules.yaml',
      'vapour_barrier:\n  adds: vapourBarrier\n  applies_to: [wood]\n  when: always\n')
    expect(() => loadCost(dir)).toThrow(/layer-rules\.yaml.*vapour_barrier\.description/)
  })
})
