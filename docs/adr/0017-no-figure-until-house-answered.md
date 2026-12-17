---
adr: 0017
status: accepted
superseded_by: []
governs:
  - src/costing/index.js
enforced_by:
  - src/costing/steps/storedHouse.test.js
last_verified: 2026-12-17
---
# 0017 — No figure is shown until the house questions are answered

**Decided 2026-11-13** (Ryan: "we can't hit them with the big number right away because the numbers will change
dramatically depending on their inputs").

## Problem

A cost figure worked out on default house details would be shown before the builder has said what house it is, and
would swing as soon as they did.

## Decision

The Cost tab asks the house questions first, nothing pre-selected. No costing runs and no figure shows until every
question is answered; a change that leaves one unanswered (switching away from mini-home) returns the result to the
placeholder. `costHouse` takes only complete answers and rejects anything else with `InvalidHouseDetailsError`, which
the screen never triggers.

## Alternatives considered

- Default house details with a figure from the start. Rejected by Ryan's call above.

## Consequences

- The screen tests (Part B, Tasks 14 and 15) enforce the flow; `enforced_by` gains them when they exist.
- The words functions (ADR 0009, amended) let the screen describe the baselines before a figure exists.
