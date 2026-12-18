import React from 'react'
import { describe, it, expect, beforeAll } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import Result from './Result'
import { INPUTS, recordOf } from './costFixtures'
import { costHouse } from '../../costing/index.js'

let record
beforeAll(async () => { record = await recordOf('doubleStud') })
const perInchPrice = (r) => r.display.detail.aboveGroundWalls.prices.find((p) => p.perInch)

describe('a per-inch fill in the own price editor', () => {
  it('has a per-inch price in the double-stud record to type against', () => {
    expect(perInchPrice(record)).toBeTruthy()
  })

  it('reads per inch beside the field and costs the typed price into the next record', async () => {
    let list = []
    render(<Result record={record} ownPrices={list} onOwnPricesChange={(next) => { list = next }} />)
    fireEvent.click(screen.getByRole('button', { name: /Above-ground walls/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Use my own prices' }))
    const price = perInchPrice(record)
    const editor = screen.getByTestId('own-prices')
    const total = within(editor).getByRole('textbox', { name: `${price.description} Total` })
    expect(document.getElementById(total.getAttribute('aria-describedby')).textContent).toBe('/sqft/in')
    fireEvent.change(total, { target: { value: '0.5' } })
    expect(list).toHaveLength(1)
    const next = await costHouse({ ...INPUTS.doubleStud, ownPrices: list })
    const after = perInchPrice(next)
    expect(after.own.value.perInch).toBe(true)
    expect(after.perInch.used.value).toBe(0.5)
    expect(after.used.value).not.toBe(price.used.value)
    expect(next.display.ownPricesInUse.value).toBe(1)
  })
})
