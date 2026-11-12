// @vitest-environment node
import { describe, it, expect } from 'vitest'
import builtIn from './builtIn.js'

describe('builtIn', () => {
  it('exposes the settings', () => {
    expect(builtIn.settings.rounding_unit_dollars).toBe(500)
  })

  it('names the source of a built-in value', () => {
    expect(builtIn.source('settings', 'year')).toBe('data/cost/settings.yaml#year')
  })
})
