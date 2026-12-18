import { describe, it, expect } from 'vitest'
import { typedFor, setTyped } from './ownPriceList'

const price = { option: 'windowsDoors.1.22[0]', context: { glazing: 'triple', usi: 1.22 }, unit: '$/sqft' }

describe('the own price list', () => {
  it('adds an entry for the option and context when a price is typed', () => {
    const list = setTyped([], price, 'material', 38.5, '2026-12-17')
    expect(list).toEqual([{ option: price.option, context: price.context, material: 38.5, unit: '$/sqft', typedOn: '2026-12-17' }])
  })
  it('keeps the other field and finds the entry whatever the order of the context', () => {
    const one = setTyped([], price, 'material', 38.5, '2026-12-17')
    const two = setTyped(one, { ...price, context: { usi: 1.22, glazing: 'triple' } }, 'labour', 9.25, '2026-12-18')
    expect(two).toHaveLength(1)
    expect(typedFor(two, price)).toMatchObject({ material: 38.5, labour: 9.25 })
  })
  it('ignores the installed depth when finding the entry', () => {
    const fill = { option: 'x.fill', context: { kind: 'a', installed_depth_in: 6 }, unit: '$/sqft' }
    const list = setTyped([], fill, 'total', 1, '2026-12-17')
    expect(typedFor(list, { ...fill, context: { kind: 'a', installed_depth_in: 9 } })).toMatchObject({ total: 1 })
  })
  it('removes a field when cleared and the entry when nothing is left', () => {
    let list = setTyped(setTyped([], price, 'material', 1, 'd'), price, 'labour', 2, 'd')
    list = setTyped(list, price, 'material', undefined, 'd')
    expect(list[0]).not.toHaveProperty('material')
    expect(setTyped(list, price, 'labour', undefined, 'd')).toEqual([])
  })
  it('does not change the list it is given', () => {
    const list = []
    setTyped(list, price, 'total', 5, 'd')
    expect(list).toEqual([])
  })
})
