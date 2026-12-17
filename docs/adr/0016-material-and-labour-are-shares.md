---
adr: 0016
status: accepted
superseded_by: []
governs:
  - src/costing/steps/split.js
  - src/costing/engine.js
  - docs/cost-system-contract.md
enforced_by:
  - src/costing/steps/split.test.js
  - src/costing/categories.test.js
last_verified: 2026-12-17
---
# 0016 — Material and labour are shares of the overall amount

**Decided 2026-11-13** (Ryan, board tab Q2, option C). Where they show: R2 option A, 2026-12-17.

## Problem

The cost system returns an overall amount and median material and labour amounts. The medians need not add up to the
overall amount, so showing them as returned would give a pair that does not add to the total.

## Decision

The overall amount stays the unit cost (M2). Where both material and labour are returned, neither is negative and
their sum is above zero, the overall amount is split by their shares (M8); otherwise the item has a total only. The
record keeps the returned amounts beside the split. A category shows a material and labour pair only when every item
in it, in both houses, has a split (returned, or an own price typed as both); made-of rows show totals only (R2).

## Alternatives considered

- Show the returned medians. Rejected: the pair would not add to the total.
- A pair on every made-of row. Rejected by R2: at $500 most of each row's pair is rounding.

## Consequences

- The contract no longer says the tool uses `amount_overall` only; it says how the other two are used.
- A category with one total-only item shows no pair, and the record says why.
