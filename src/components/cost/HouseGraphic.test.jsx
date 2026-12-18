import React from 'react'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import HouseGraphic from './HouseGraphic'

const FULL = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement', heatPump: 'no' }
const draw = (answers) => render(<HouseGraphic answers={answers} />).container.querySelector('svg')
const parts = (svg) => [...svg.querySelectorAll('[data-part]')].map((e) => e.getAttribute('data-part'))
const count = (svg, part) => svg.querySelectorAll(`[data-part="${part}"]`).length

describe('the house graphic draws only what is answered', () => {
  it('nothing answered: only the ground line, no house, windows, foundation, heat pump or neighbours', () => {
    const svg = draw({})
    expect(svg.querySelector('.hg-ground')).toBeTruthy()
    expect(count(svg, 'walls')).toBe(0)
    expect(count(svg, 'roof')).toBe(0)
    expect(count(svg, 'door')).toBe(0)
    expect(count(svg, 'windows')).toBe(0)
    expect(count(svg, 'foundation')).toBe(0)
    expect(count(svg, 'heat-pump')).toBe(0)
    expect(count(svg, 'neighbour')).toBe(0)
  })

  it('a foundation appears once answered, for each of the three', () => {
    for (const foundation of ['basement', 'crawlSpace', 'slab']) {
      expect(count(draw({ ...FULL, foundation }), 'foundation')).toBe(1)
    }
    expect(count(draw({ ...FULL, foundation: undefined }), 'foundation')).toBe(0)
  })

  it('windows appear once answered, with more glass for more windows', () => {
    expect(count(draw({ ...FULL, windowsBand: undefined }), 'windows')).toBe(0)
    const fewer = draw({ ...FULL, windowsBand: 'fewer' })
    const typical = draw({ ...FULL, windowsBand: 'typical' })
    const more = draw({ ...FULL, windowsBand: 'more' })
    expect(count(fewer, 'windows')).toBe(2)
    expect(count(typical, 'windows')).toBe(4)
    expect(count(more, 'windows')).toBe(4)
    const width = (svg) => Number(svg.querySelector('[data-part="windows"]').getAttribute('width'))
    expect(width(more)).toBeGreaterThan(width(typical))
  })

  it('the heat pump is drawn on yes only', () => {
    expect(count(draw({ ...FULL, heatPump: 'yes' }), 'heat-pump')).toBe(1)
    expect(count(draw({ ...FULL, heatPump: 'no' }), 'heat-pump')).toBe(0)
    expect(count(draw({ ...FULL, heatPump: undefined }), 'heat-pump')).toBe(0)
  })

  it('neighbours: none for a single detached house, one at a row end, two in a row middle', () => {
    expect(count(draw({ ...FULL, houseType: 'singleDetached' }), 'neighbour')).toBe(0)
    expect(count(draw({ ...FULL, houseType: 'rowEnd' }), 'neighbour')).toBe(1)
    expect(count(draw({ ...FULL, houseType: 'rowMiddle' }), 'neighbour')).toBe(2)
  })

  it('a door always, a second storey on two storeys', () => {
    expect(count(draw(FULL), 'door')).toBe(1)
    expect(count(draw({ ...FULL, storeys: 2 }), 'upper-storey')).toBe(1)
    expect(count(draw({ ...FULL, storeys: 1 }), 'upper-storey')).toBe(0)
  })

  it('a mini-home is drawn long and low, with skirting for its crawl space', () => {
    const mini = draw({ ...FULL, houseType: 'miniHome', storeys: 1, sizeBand: 'miniHome', foundation: 'crawlSpace' })
    const house = draw(FULL)
    const wide = (svg) => Number(svg.querySelector('[data-part="walls"]').getAttribute('width'))
    expect(wide(mini)).toBeGreaterThan(wide(house))
    expect(count(mini, 'foundation')).toBe(1)
  })

  it('draws the same parts again for the same answers', () => {
    expect(parts(draw(FULL))).toEqual(parts(draw({ ...FULL })))
  })
})

describe('the house graphic is plain filled shapes and takes its colours from the theme', () => {
  it('has no outlines and no colours of its own', () => {
    const svg = draw({ ...FULL, heatPump: 'yes', houseType: 'rowMiddle' })
    expect(svg.outerHTML).not.toMatch(/stroke/)
    expect(svg.outerHTML).not.toMatch(/#[0-9a-f]{3,6}\b/i)
    expect(readFileSync(resolve('src/components/cost/HouseGraphic.jsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{6}\b|rgb\(/)
  })

  it('the colour tokens are in App.css, each with a dark value', () => {
    const css = readFileSync(resolve('src/App.css'), 'utf8')
    const light = css.match(/:root\s*\{[^}]*\}/)[0]
    const dark = css.match(/\.dark\s*\{[^}]*\}/)[0]
    expect(light).toMatch(/--house-gold:\s*#C17F47/i)
    expect(light).toMatch(/--house-teal:\s*#47A68C/i)
    for (const token of ['roof', 'upper', 'ground', 'below', 'door', 'gold', 'teal', 'grey']) {
      expect(light).toMatch(new RegExp(`--house-${token}:`))
      expect(dark).toMatch(new RegExp(`--house-${token}:`))
    }
  })
})

describe('the house graphic says the house in words', () => {
  it('a full house: the summary words, and the heat pump', () => {
    const label = draw({ ...FULL, heatPump: 'yes' }).getAttribute('aria-label')
    expect(label).toBe('Your house: Single detached · 2 storeys · under 2,000 sq ft · typical windows · basement, with a heat pump')
    expect(draw(FULL).getAttribute('aria-label')).toBe('Your house: Single detached · 2 storeys · under 2,000 sq ft · typical windows · basement')
  })
  it('a part answer says only what is answered; nothing answered says so', () => {
    const label = draw({ houseType: 'rowEnd', windowsBand: 'more' }).getAttribute('aria-label')
    expect(label).toMatch(/row end/i)
    expect(label).toMatch(/more windows/i)
    expect(label).not.toMatch(/basement|storeys|heat pump/i)
    expect(draw({}).getAttribute('aria-label')).toMatch(/not answered|no answers/i)
  })
  it('says no costing figure', () => {
    expect(draw(FULL).getAttribute('aria-label')).not.toMatch(/\$/)
  })
  it('is an image to a screen reader', () => {
    const svg = draw(FULL)
    expect(svg.getAttribute('role')).toBe('img')
  })
})
