---
adr: 0018
status: accepted
superseded_by: []
governs:
  - data/cost/taxonomy-lookup.yaml
  - src/costing/steps/categoryItems.js
  - src/costSystem/index.js
  - docs/cost-system-contract.md
enforced_by:
  - src/costing/seamUnits.test.js
  - src/costSystemStandIn/units.test.js
  - src/costing/steps/categoryItems.test.js
last_verified: 2026-12-17
---
# 0018 — An option's ratings reach the cost system as context on its item

**Decided 2026-12-17** (Ryan, R1 option A: "Generic item with the option's ratings as context, as in the measures
list sent to Volta on 12-11").

## Problem

The cost system's items are generic (an HRV, a propane storage water heater, a double-glazed vinyl window). The
options a builder picks differ by rating (SRE, UEF, U-value), and the price may differ with it.

## Decision

Each option asks for its item from the measures list, with the option's ratings as context exactly as that list
states them (windows: glazing, frame material, USI; HRV: sensible recovery and the airflow size class; water heaters:
EF or UEF and tank size, none for tankless; airtightness: the ACH50 target). Each item carries its own takeoff unit.
Quantities are never sent. The cost system finds the best data for the item and context (ADR 0007).

## Alternatives considered

- A separate taxonomy ID per rating. Rejected: the list sent to Volta uses context, and IDs per rating would multiply
  the taxonomy.

## Consequences

- The stand-in answers differently by context and by unit, and a test fails if it ignores either.
- Airtightness untested asks for nothing; tested asks for air-seal detailing at its target and a blower door test,
  as the list does.
