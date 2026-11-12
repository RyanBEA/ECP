// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { buildCostJson, generatedCostDir } from './generateCost.js'

describe('generated cost JSON', () => {
  const built = buildCostJson()
  for (const [name, expected] of Object.entries(built)) {
    it(`${name} matches data/cost/`, () => {
      const path = join(generatedCostDir, name)
      const stale = `src/data/generated/cost/${name} is stale: run npm run generate`
      expect(existsSync(path), stale).toBe(true)
      expect(JSON.parse(readFileSync(path, 'utf8')), stale).toEqual(expected)
    })
  }
})
