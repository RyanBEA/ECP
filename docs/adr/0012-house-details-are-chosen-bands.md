---
adr: 0012
status: accepted
superseded_by: []
governs:
  - data/cost/house-defaults.yaml
  - src/costing/steps/storedHouse.js
  - src/costing/steps/quantities.js
enforced_by:
  - src/costing/steps/storedHouse.test.js
  - src/costing/steps/houseQuantities.test.js
  - scripts/loadCost.test.js
last_verified: 2026-12-17
---
# 0012 — House details are chosen bands, resolved to stored houses

**Decided 2026-11-13** (Ryan, in the Cost tab brainstorm; the bands and the 2,000 sq ft threshold are his: "sure
let's do 2000 as the threshold"). Mini-home and crawl space details 2026-12-17.

## Problem

A builder at early estimating does not know, or want to type, a footprint, storey height or window area. Typed
measurements also make every costing a one-off that Capability 3 cannot share.

## Decision

The builder answers five choices: house type, storeys above ground, floor area above ground (under 2,000 sq ft, or
2,000 sq ft and over), windows (fewer, typical, more) and foundation (basement, crawl space, slab). Each combination
of type, storeys and size band names one stored house in `data/cost/house-defaults.yaml`, with every dimension the
quantities need. The windows band picks a built-in fraction (0.14, 0.195, 0.25, the values Capability 3 models). A
mini-home is one stored house, one storey, always on a vented crawl space. `storedHouse()` rejects any other
combination with `InvalidHouseDetailsError`. The stored houses are placeholders until Volta's archetypes arrive.

## Alternatives considered

- Typed dimensions, as piece 1 had. Rejected: the builder does not have them at this stage, and the figures would
  not match the houses Capability 3 models.

## Consequences

- The same five answers always give the same quantities, and Capability 3 can use the same houses.
- A data check keeps every stored house's openings larger than its door area at the smallest windows band.
- Piece 1's typed-house path survives only as the inner entry `costResolvedHouse`, used by tests (design 5.1).
