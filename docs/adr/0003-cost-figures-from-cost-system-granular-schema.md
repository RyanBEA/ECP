---
adr: 0003
status: accepted
governs:
  - docs/cost-system-contract.md
  - src/costSystem/
  - src/costSystemStandIn/
  - src/costing/engine.js
enforced_by:
  - src/costSystemStandIn/contractSuite.js
  - src/costing/costHouse.test.js
  - src/structure.test.js
last_verified: 2026-11-12
---
# 0003 — All cost figures come from the cost system, to an assumed granular schema

**Decided 2026-11-10** (Ryan).

## Problem

The tool shows costs, and the service that will supply them (the cost system) does not have an API yet. Its response
shape is partly published; its request shape is not. The tool has to be built before those are final.

## Decision

Every cost figure comes from the cost system. The tool holds no prices of its own. Until the real API exists the tool
works to an assumed schema behind a single seam, with a stand-in answering in that schema. The assumption is the
granular one: the tool asks for each item separately (for a built wall, every layer) and receives a unit cost for each.

> "ALL of the cost figures will come from the cost system."
>
> "the more granular approach is probably safest given that uncertainty."

Quantities are worked out by the tool and are never sent.

## Alternatives considered

- Assume a coarse schema (one cost per wall). Rejected: going from granular to coarse later is a reduction; going the
  other way is a redesign.
- Bundle a price table in the tool, as the prototype did. Rejected: it gives the tool its own prices and its own keys.

## Consequences

- The assumed schema is a placeholder and must be marked as one wherever it appears.
- A wall picked by RSI only has no layers to send. It is resolved in the tool, through a built-in table of assumed
  walls (ADR 0008, amended 2026-11-12).
- The assumed schema is written down in one place, `docs/cost-system-contract.md` (ADR 0010).
- When the real API arrives, the change should be confined to the module at the seam.
