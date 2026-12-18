---
adr: 0013
status: accepted
superseded_by: []
governs:
  - src/costing/steps/ownPrices.js
  - src/costing/steps/difference.js
  - src/costing/engine.js
enforced_by:
  - src/costing/steps/ownPrices.test.js
  - src/costing/steps/sameOwnPrice.test.js
  - src/costing/costHouseChoices.test.js
  - src/costing/categories.test.js
last_verified: 2026-12-17
---
# 0013 — A builder's own price belongs to the option

**Decided 2026-11-13** (Ryan, board tab Q3, option A: "we provide a price and they can override").

## Problem

A builder who knows their own price for something should see the tool use it, and should not have to type it again
for every wall, house or depth it appears in.

## Decision

An own price is filed under the tool's option plus the context that changes its unit cost (for example XPS 2 in; a
fill per inch of depth per sq ft; HRV 75% SRE at its size class; a water heater part by the part, whatever heater it
serves). The option is named by a stable key, never a list position: a wall layer by its lookup key, an item of a
list by its option and slot (`windowsDoors.1.22.windows`), a water heater part by its slot. A price is kept with the
unit it was typed in and is ignored, with the reason in the record, on an item priced in another unit. It replaces
the returned unit cost of that option wherever it appears, in either house, an item the cost system has no estimate
for included. Typed as material
and labour, the total follows; typing one keeps the other's split value; an item with no split needs both or a
total. The record keeps the returned value beside the own price, labelled `user`, and which was used. A made-of row
is "the same" only when both houses have the same item at the same unit cost used. Own prices are kept in the
browser for now.

## Alternatives considered

- A price per house or per wall. Rejected by Ryan's call: the price is "my price for 2 in XPS".

## Consequences

- An own price on one of two options matched to one item makes a real difference, and the row shows it.
- Nothing here stops own prices being sent to BEA later (`ecp-collect-builder-prices`).
