---
adr: 0009
status: accepted
governs:
  - src/costing/index.js
  - src/costing/engine.js
enforced_by:
  - src/structure.test.js
last_verified: 2026-11-12
---
# 0009 — The record is the only thing a screen reads about cost

**Decided 2026-11-10** (Ryan accepted the module picture: "This all looks good").

## Problem

If a screen does its own arithmetic on costs, a figure on screen can differ from the figure that was checked, and
checking the tool means reading front-end code.

## Decision

`costHouse` is the one function a screen calls, and the record it returns is the one thing a screen reads. A screen
draws and searches what the record holds. It does no cost arithmetic. Nothing outside `src/costing/` imports any
file in it other than `src/costing/index.js`.

## Alternatives considered

- Expose the individual steps to screens. Rejected: every exposed step is another seam to understand, and another
  place a figure can be recomputed differently.

## Consequences

- Anything a screen needs to show must be in the record, so the record grows with the screens.
- The JSON opened to check a figure is the same data the screen drew from (ADR 0005).
