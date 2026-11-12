---
adr: 0008
status: accepted
governs:
  - data/cost/assumed-walls.yaml
  - src/costing/steps/pickToWall.js
enforced_by:
  - src/costing/assumedWalls.test.js
  - src/costing/steps/pickToWall.test.js
last_verified: 2026-11-12
---
# 0008 — A wall picked by RSI only is resolved in the tool, for now

**Decided 2026-11-10** (Ryan).

## Problem

A builder can pick an above-ground wall by RSI level without building it. That pick has no layers to ask the cost
system for, and it must still have a cost. Whether the tool or the cost system should decide which wall an RSI
level stands for is not settled, and cannot be until the cost system's API exists.

## Decision

The tool keeps a built-in table of the wall assumed for each RSI level and costs that wall like any built wall.

> "whether an RSI-only selection logic happens in the ECP or in API is irrelevent right now; we have to do it here
> until the API is done. when it is, we can retire that logic or keep using it depending on the outcome for the API."

Each assumed wall must earn exactly its level's points through the production RSI calculation.

## Alternatives considered

- Mark an RSI-only wall as not costed until the API exists. Rejected by Ryan: "we really should have a cost for
  RSI-only."
- Send the RSI to the cost system. Not possible yet: the taxonomy snapshot has no item keyed on a wall's RSI.

## Consequences

- The rows are placeholders. Which wall each level stands for is BEA's to define (D1 section 5.2).
- A baseline may name an RSI level; it resolves through the same table.
- If the logic moves to the cost system, `assumed-walls.yaml` and the pick-to-wall step are what is retired.
