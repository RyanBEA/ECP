---
adr: 0007
status: accepted
governs:
  - docs/cost-system-contract.md
  - src/costSystem/index.js
  - src/costSystemStandIn/
enforced_by:
  - src/costSystemStandIn/contractSuite.js
  - src/costSystemStandIn/standIn.test.js
  - src/costSystem/costSystem.test.js
  - src/costing/costHouse.test.js
last_verified: 2026-11-12
---
# 0007 — The cost system answers per layer, possibly from something close

**Decided 2026-11-10 and 2026-11-12** (Ryan).

## Problem

The cost system's API does not exist. The tool has to assume what an answer looks like, and the cost system is
meant to find the best data for a request even when it has none for the exact item.

## Decision

The tool assumes one returned entry for each item it asks for, at the level it asked (a cost for that wall layer).
An entry may be drawn from something close, and says so.

> "assume that the API will always return layer data. that way we can build the 'made of' breakdown and only modify
> it if for some reason the API can't give the layer-level detail."
>
> "let's say the request is for a wall with 2.5 inches of foam, but we only have data points for 2 and 3 inches of
> foam, the API may roll up to thick foam (2\"+)."

The unit cost is used as returned. The tool does not adjust it, and two different options returning the same cost
is normal. The stand-in answers a few items this way as rows in its table; it has no roll-up logic of its own.

## Alternatives considered

- Design for an answer that covers several items (one cost for a whole wall). Deferred: it breaks the per-layer
  breakdown, and nothing says the API will do it.
- Have the stand-in work out roll-ups from sparse data. Rejected: that is the cost system's logic, and a second
  copy would have to be kept in step with it.

## Consequences

- The shape of "what this was drawn from" (`resolution_applied`) is BEA's placeholder until Volta defines it.
- If the cost system ever answers above layer level, the contract, the client's translation and the record's
  "made of" rows change.
