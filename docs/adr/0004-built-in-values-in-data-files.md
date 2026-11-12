---
adr: 0004
status: accepted
governs:
  - data/cost/
  - scripts/loadCost.js
  - scripts/generateCost.js
  - src/costing/builtIn.js
enforced_by:
  - scripts/loadCost.test.js
  - scripts/loadTaxonomyLookup.test.js
  - src/costing/assumedWalls.test.js
  - src/costing/costHouse.test.js
last_verified: 2026-11-12
---
# 0004 — Built-in values live in readable data files

**Decided 2026-11-10** (Ryan).

## Problem

A cost figure depends on values that come from neither the builder nor the cost system: what a baseline house
contains, default house dimensions, which layers a wall is given, the lookup from a layer to a taxonomy ID, rounding.
There is no code table to check them against, and in the prototype they were spread through the source.

## Decision

Every value or rule fixed inside the tool lives in a data file that can be read and checked line by line, separate
from the code that uses it. This is the same arrangement the points calculation uses for material properties
(`data/materials/*.yaml`).

> "I primarily review the yaml, checking every value against the code assumptions"
>
> "we need to be able to inspect and change the baseline assumptions."

## Alternatives considered

- Constants in source files. Rejected: reviewing them means reading code.

## Consequences

- The data files are the list of the tool's own assumptions; nothing built in may exist outside them.
- Formulas stay few and are reviewed one by one; values are reviewed in the data files.
