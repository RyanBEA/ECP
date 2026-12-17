import React from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act, render, screen, fireEvent } from '@testing-library/react'
import { useCosting, COSTING_PAUSE_MS } from './useCosting'
import Unavailable, { UNAVAILABLE_TEXT } from './Unavailable'
import * as costing from '../../costing/index.js'

vi.mock('../../costing/index.js', async (importOriginal) => {
  const real = await importOriginal()
  return { ...real, costHouse: vi.fn() }
})

const house = { houseType: 'singleDetached', storeys: 2, sizeBand: 'under2000', windowsBand: 'typical', foundation: 'basement' }
const base = { active: true, houseDetails: house, designPicks: { aboveGroundWalls: null }, baselineId: 'b1', ownPrices: [] }
const rec = (n) => ({ n })

beforeEach(() => { vi.useFakeTimers(); costing.costHouse.mockReset() })
afterEach(() => { vi.useRealTimers() })

const settle = async (ms = COSTING_PAUSE_MS) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms) }) }

describe('when costing runs', () => {
  it('does not run while the Cost tab is not showing', async () => {
    renderHook(() => useCosting({ ...base, active: false }))
    await settle(1000)
    expect(costing.costHouse).not.toHaveBeenCalled()
  })

  it.each([['house details', { houseDetails: null }], ['baseline', { baselineId: null }]])('does not run while the %s is unanswered', async (_n, over) => {
    const { result } = renderHook(() => useCosting({ ...base, ...over }))
    await settle(1000)
    expect(costing.costHouse).not.toHaveBeenCalled()
    expect(result.current.status).toBe('idle')
    expect(result.current.record).toBeNull()
  })

  it('waits for the pause, then costs once with exactly the inputs', async () => {
    costing.costHouse.mockResolvedValue(rec(1))
    const { result } = renderHook(() => useCosting(base))
    expect(result.current.status).toBe('waiting')
    await settle(COSTING_PAUSE_MS - 1)
    expect(costing.costHouse).not.toHaveBeenCalled()
    await settle(1)
    expect(costing.costHouse).toHaveBeenCalledTimes(1)
    expect(costing.costHouse).toHaveBeenCalledWith({ houseDetails: house, designPicks: base.designPicks, baselineId: 'b1', ownPrices: [] })
    expect(Object.keys(costing.costHouse.mock.calls[0][0].houseDetails)).not.toContain('heatPump')
    expect(result.current).toMatchObject({ status: 'ready', record: rec(1), stale: false })
  })

  it('a run of changes inside the pause costs once, on the last', async () => {
    costing.costHouse.mockResolvedValue(rec(1))
    const { rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    for (const id of ['b2', 'b3', 'b4']) { await settle(100); rerender({ ...base, baselineId: id }) }
    await settle(COSTING_PAUSE_MS)
    expect(costing.costHouse).toHaveBeenCalledTimes(1)
    expect(costing.costHouse.mock.calls[0][0].baselineId).toBe('b4')
  })

  it('a new object with the same contents does not cost again', async () => {
    costing.costHouse.mockResolvedValue(rec(1))
    const { rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    await settle()
    rerender({ ...base, designPicks: { aboveGroundWalls: null }, houseDetails: { ...house } })
    await settle(1000)
    expect(costing.costHouse).toHaveBeenCalledTimes(1)
  })
})

describe('late answers are dropped (answers changed mid-costing)', () => {
  it('three changes in a second, the first resolving last: only the last is shown', async () => {
    const resolvers = []
    costing.costHouse.mockImplementation(() => new Promise((res) => resolvers.push(res)))
    const { result, rerender } = renderHook((p) => useCosting(p), { initialProps: { ...base, baselineId: 'b1' } })
    await settle()                                   // call 1 in flight
    rerender({ ...base, baselineId: 'b2' }); await settle()   // call 2 in flight
    rerender({ ...base, baselineId: 'b3' }); await settle()   // call 3 in flight
    expect(costing.costHouse).toHaveBeenCalledTimes(3)
    await act(async () => { resolvers[2](rec(3)) })
    await act(async () => { resolvers[1](rec(2)) })
    await act(async () => { resolvers[0](rec(1)) })  // first resolves last
    expect(result.current).toMatchObject({ status: 'ready', record: rec(3), stale: false })
  })

  it('a result arriving after an answer was cleared is dropped and nothing runs', async () => {
    let resolve
    costing.costHouse.mockImplementation(() => new Promise((r) => { resolve = r }))
    const { result, rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    await settle()
    rerender({ ...base, baselineId: null })
    await act(async () => { resolve(rec(1)) })
    await settle(1000)
    expect(costing.costHouse).toHaveBeenCalledTimes(1)
    expect(result.current).toMatchObject({ status: 'idle', record: null })
  })

  it('while a newer costing is pending the last record stays, marked stale', async () => {
    costing.costHouse.mockResolvedValueOnce(rec(1))
    const { result, rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    await settle()
    expect(result.current.record).toEqual(rec(1))
    costing.costHouse.mockImplementation(() => new Promise(() => {}))
    rerender({ ...base, baselineId: 'b2' })
    expect(result.current).toMatchObject({ status: 'waiting', record: rec(1), stale: true })
  })

  it('does not cost again when the tab is shown again with the same inputs', async () => {
    costing.costHouse.mockResolvedValue(rec(1))
    const { result, rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    await settle()
    rerender({ ...base, active: false }); await settle(1000)
    rerender(base); await settle(1000)
    expect(costing.costHouse).toHaveBeenCalledTimes(1)
    expect(result.current.record).toEqual(rec(1))
  })
})

describe('prices unavailable', () => {
  it('an unreachable cost system gives status unavailable; retry and any change try again', async () => {
    costing.costHouse.mockRejectedValueOnce(new costing.CostSystemUnreachableError())
    const { result, rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    await settle()
    expect(result.current.status).toBe('unavailable')
    costing.costHouse.mockResolvedValueOnce(rec(2))
    act(() => result.current.retry())
    await settle()
    expect(costing.costHouse).toHaveBeenCalledTimes(2)
    expect(result.current).toMatchObject({ status: 'ready', record: rec(2) })

    costing.costHouse.mockRejectedValueOnce(new costing.CostSystemUnreachableError())
    rerender({ ...base, baselineId: 'b2' }); await settle()
    expect(result.current.status).toBe('unavailable')
    costing.costHouse.mockResolvedValueOnce(rec(3))
    rerender({ ...base, baselineId: 'b3' }); await settle()
    expect(result.current).toMatchObject({ status: 'ready', record: rec(3) })
  })

  it('any other rejection is not called unavailable: it is thrown to the nearest error boundary', async () => {
    const boom = new costing.InvalidHouseDetailsError('no such house')
    costing.costHouse.mockRejectedValue(boom)
    const seen = []
    class Boundary extends React.Component {
      state = { error: null }
      static getDerivedStateFromError(error) { return { error } }
      componentDidCatch(e) { seen.push(e) }
      render() { return this.state.error ? <p>caught</p> : this.props.children }
    }
    const Probe = () => { useCosting(base); return <p>probe</p> }
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<Boundary><Probe /></Boundary>)
    await settle()
    expect(screen.getByText('caught')).toBeTruthy()
    expect(seen[0]).toBe(boom)
    spy.mockRestore()
  })
})

describe('Unavailable', () => {
  it('shows the words of the design and a Try again button', () => {
    const retry = vi.fn()
    render(<Unavailable onRetry={retry} />)
    expect(screen.getByText('Prices are temporarily unavailable. Your points are not affected. Your house details and your own prices are kept.')).toBeTruthy()
    expect(UNAVAILABLE_TEXT).toBe('Prices are temporarily unavailable. Your points are not affected. Your house details and your own prices are kept.')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })
})

describe('reverting to the costed inputs', () => {
  it('B and back to A within the pause restores ready, not stale', async () => {
    costing.costHouse.mockResolvedValue(rec(1))
    const { result, rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    await settle()
    rerender({ ...base, baselineId: 'b2' })
    expect(result.current.stale).toBe(true)
    rerender(base)
    await settle(1000)
    expect(result.current).toMatchObject({ status: 'ready', record: rec(1), stale: false })
    expect(costing.costHouse).toHaveBeenCalledTimes(1)
  })

  it('B unavailable, then back to A restores ready with A record', async () => {
    costing.costHouse.mockResolvedValueOnce(rec(1)).mockRejectedValueOnce(new costing.CostSystemUnreachableError())
    const { result, rerender } = renderHook((p) => useCosting(p), { initialProps: base })
    await settle()
    rerender({ ...base, baselineId: 'b2' }); await settle()
    expect(result.current.status).toBe('unavailable')
    rerender(base)
    expect(result.current).toMatchObject({ status: 'ready', record: rec(1), stale: false })
  })
})
