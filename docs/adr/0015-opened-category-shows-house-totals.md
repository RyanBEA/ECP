---
adr: 0015
status: accepted
superseded_by: []
governs:
  - src/costing/steps/display.js
enforced_by:
  - src/costing/steps/display.test.js
last_verified: 2026-12-17
---
# 0015 — An opened category shows each house's total

**Decided 2026-11-13** (Ryan: "I'd like to see the current design and baseline as the total costs").

## Problem

Piece 1's rule was that the tool shows differences, not absolute prices. A builder opening one category wants to see
what each house's version costs, not only the gap.

## Decision

An opened category shows this design's total, the baseline's total and the difference. The baseline's total is
rounded to the unit (ADR 0014); this design's is that plus the shown difference, so the two always subtract to the
difference shown. The headline and the category list still show differences only.

## Alternatives considered

- Differences per sq ft only. Rejected by Ryan's call above.

## Consequences

- "The tool shows differences, not absolute prices" now holds for the headline and the list, not for an opened
  category (CONTEXT.md amended).
- This design's total can be up to one and a half units from exact, which the methodology states.
