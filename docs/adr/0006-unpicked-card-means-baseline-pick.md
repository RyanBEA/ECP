---
adr: 0006
status: accepted
governs:
  - src/costing/steps/resolveHouses.js
enforced_by:
  - src/costing/steps/resolveHouses.test.js
  - src/costing/costHouse.test.js
last_verified: 2026-11-12
---
# 0006 — An unpicked card means the selected baseline's pick

**Decided 2026-11-10** (Ryan).

## Problem

In the prototype the Cost tab read an unpicked card as "same as the baseline" and the Optimize tab read it as
"code minimum". The same design showed two different costs depending on the tab.

## Decision

For cost, an unpicked card means whatever the selected baseline has for that card, everywhere in the tool. For points,
an unpicked card still earns nothing.

Ryan's answer to how the two tabs should treat an unpicked card:

> "I think this is simply solved by making the selected baseline true"

on both tabs.

## Alternatives considered

- Read an unpicked card as the code minimum everywhere. Rejected: the cost of a design would change with cards the
  builder never touched.

## Consequences

- The Cost and Optimize tabs agree on what the current design costs.
- A baseline may contain picks that would earn points. A builder who leaves that card unpicked is priced as having the
  baseline's pick and has not claimed its points; Optimize may suggest claiming them at no extra cost.
