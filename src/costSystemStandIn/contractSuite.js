// The contract tests. They state what the tool assumes of a cost system (docs/cost-system-contract.md)
// and run against any function that answers a request, so the same tests can later be pointed at the
// real API. Not a test file itself: calling runContractSuite registers the tests.
import { describe, it, expect } from 'vitest'

const TARGET_MATCHES = ['exact', 'adjacent_option', 'context_band', 'backstop']
const QUANTITY_KEYS = ['quantity', 'area', 'sqft']

function request(targetIds, takeoff_unit = 'per_sqft_wall') {
  return {
    region: 'CA-NS',
    year: 2026,
    construction_context: 'new_construction',
    targets: targetIds.map((target_id) => ({ target_id, takeoff_unit })),
  }
}

function keysDeep(value, found = []) {
  if (Array.isArray(value)) value.forEach((v) => keysDeep(v, found))
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      found.push(k)
      keysDeep(v, found)
    }
  }
  return found
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v)
const isNumberOrNull = (v) => v === null || isNumber(v)

export function assertCostedEntryShape(entry) {
  expect(typeof entry.target_id).toBe('string')
  expect(typeof entry.takeoff_unit).toBe('string')
  expect(isNumber(entry.amount_overall)).toBe(true)
  expect(isNumberOrNull(entry.amount_material)).toBe(true)
  expect(isNumberOrNull(entry.amount_labour)).toBe(true)
  expect(entry).toHaveProperty('amount_components')
  expect(entry.amount_components === null || typeof entry.amount_components === 'object').toBe(true)
  for (const k of ['n_total', 'n_overall', 'n_material', 'n_labour']) {
    expect(isNumber(entry.field_availability[k])).toBe(true)
  }
  expect(typeof entry.currency).toBe('string')
  expect(typeof entry.region_requested).toBe('string')
  expect(typeof entry.region_used).toBe('string')
  expect(isNumber(entry.year_requested)).toBe(true)
  expect(isNumber(entry.year_used)).toBe(true)
  expect(typeof entry.certainty.tier).toBe('string')
  expect(isNumber(entry.certainty.sample_size)).toBe(true)
  expect(typeof entry.derivation).toBe('string')
  const resolution = entry.resolution_applied
  expect(TARGET_MATCHES).toContain(resolution.target_match)
  if ('band' in resolution) expect(typeof resolution.band).toBe('string')
  if ('drawn_from' in resolution) {
    expect(Array.isArray(resolution.drawn_from)).toBe(true)
    resolution.drawn_from.forEach((id) => expect(typeof id).toBe('string'))
  }
}

export function assertNoQuantity(req) {
  const keys = keysDeep(req).map((k) => k.toLowerCase())
  for (const banned of QUANTITY_KEYS) expect(keys).not.toContain(banned)
}

// knownTakeoffUnit: the unit the known target is priced in; wrongTakeoffUnit: a unit it is not priced in.
export function runContractSuite(answerFn, { knownTargetId, unknownTargetId, knownTakeoffUnit = 'per_sqft_wall', wrongTakeoffUnit = 'per_opening' }) {
  describe('cost-system contract', () => {
    it('returns exactly one entry per target, in order', async () => {
      const ids = [knownTargetId, unknownTargetId, knownTargetId]
      const response = await answerFn(request(ids))
      expect(response.estimates.map((e) => e.target_id)).toEqual(ids)
    })

    it('repeated targets each get their own entry', async () => {
      const response = await answerFn(request([knownTargetId, knownTargetId]))
      expect(response.estimates).toHaveLength(2)
      expect(response.estimates[0]).toEqual(response.estimates[1])
      expect(response.estimates[0]).not.toBe(response.estimates[1])
    })

    it('every costed entry has a numeric amount_overall and the listed fields with the listed types', async () => {
      const response = await answerFn(request([knownTargetId]))
      const costed = response.estimates.filter((e) => !e.no_estimate)
      expect(costed.length).toBeGreaterThan(0)
      costed.forEach(assertCostedEntryShape)
    })

    it('resolution_applied.target_match is one of the four values', async () => {
      const response = await answerFn(request([knownTargetId]))
      for (const entry of response.estimates.filter((e) => !e.no_estimate)) {
        expect(TARGET_MATCHES).toContain(entry.resolution_applied.target_match)
      }
    })

    it('an unknown target returns no_estimate with a derivation string', async () => {
      const response = await answerFn(request([unknownTargetId]))
      const [entry] = response.estimates
      expect(entry.target_id).toBe(unknownTargetId)
      expect(entry.no_estimate).toBe(true)
      expect(typeof entry.derivation).toBe('string')
      expect(entry.derivation.length).toBeGreaterThan(0)
      expect(entry).not.toHaveProperty('amount_overall')
    })

    it('each costed entry carries the unit it was asked in', async () => {
      const response = await answerFn(request([knownTargetId], knownTakeoffUnit))
      expect(response.estimates[0].takeoff_unit).toBe(knownTakeoffUnit)
    })

    it('a target asked in a unit it is not priced in returns no_estimate with a derivation, never an amount', async () => {
      const response = await answerFn(request([knownTargetId], wrongTakeoffUnit))
      const [entry] = response.estimates
      expect(entry.target_id).toBe(knownTargetId)
      expect(entry.no_estimate).toBe(true)
      expect(entry.derivation.length).toBeGreaterThan(0)
      expect(entry).not.toHaveProperty('amount_overall')
    })

    it('the response is a Promise that is not yet resolved synchronously', async () => {
      const pending = answerFn(request([knownTargetId]))
      expect(typeof pending.then).toBe('function')
      let settled = false
      pending.then(() => {
        settled = true
      })
      expect(settled).toBe(false)
      await pending
      expect(settled).toBe(true)
    })

    it('the request carries no key named quantity, area or sqft anywhere', () => {
      const req = request([knownTargetId, unknownTargetId])
      req.targets[0].context = { installed_depth_in: 3.5, airflow_ls: 45, usi: 1.44 }
      assertNoQuantity(req)
      expect(() => assertNoQuantity({ ...req, quantity: 1 })).toThrow()
      expect(() => assertNoQuantity({ ...req, targets: [{ context: { sqft: 5 } }] })).toThrow()
    })
  })
}
