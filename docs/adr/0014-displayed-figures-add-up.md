---
adr: 0014
status: accepted
superseded_by: []
governs:
  - src/costing/steps/roundToAddUp.js
  - src/costing/steps/display.js
  - data/cost/settings.yaml
enforced_by:
  - src/costing/steps/roundToAddUp.test.js
  - src/costing/steps/display.test.js
  - src/costing/steps/displayGate.test.js
last_verified: 2026-12-17
---
# 0014 — Displayed figures are rounded so every list adds up

**Decided 2026-11-13** (Ryan, board tab Q8: the category list adds up to the headline, "OK"). The $50 unit inside an
opened category: Ryan, 2026-12-17, at the record gate.

## Problem

Rounding each figure on its own makes a list that does not add up to the total above it, and a builder reads that as
an error. Rounding to $500 inside an opened category made a $250 part read +$500 and a builder's own $4,200 HRV read
$4,000.

## Decision

M4 rounds the headline only. Every other dollar figure that is part of a sum is rounded by M9 (largest remainder,
ties to the larger exact figure, then list order) so it adds up to a figure already shown. The headline and the
category list use $500. Inside an opened category the two totals, the difference, the made-of rows and the material
and labour pair use $50 and add up among themselves. Per-unit figures are shown to the cent, and a material and
labour pair is rounded by M9 at one cent to add to its total. Both units are built-in values.

## Alternatives considered

- Round each figure independently. Rejected: lists stop adding up.
- $500 everywhere. Rejected by Ryan on 2026-12-17 for the reason above.

## Consequences

- Every figure is within one unit of its exact value; an opened category's design total within $75.
- An opened category's $50 difference may differ from its $500 line in the list. That is expected.
- This amends how M4 is applied (piece 1 rounded the one category's figure as the headline).
