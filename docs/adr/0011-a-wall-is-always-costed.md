---
adr: 0011
status: accepted
governs:
  - data/cost/taxonomy-lookup.yaml
  - data/cost/reference/ecp-measures-2026-12-11-ids.json
  - src/costing/steps/wallToLayers.js
  - src/costing/steps/layersToItems.js
enforced_by:
  - src/costing/taxonomyLookup.test.js
  - src/costing/steps/wallToLayers.test.js
  - src/costing/steps/layersToItems.test.js
  - src/costing/alwaysCosted.test.js
last_verified: 2026-12-17
---
# 0011 — A wall is always costed; where the taxonomy has no item, the lookup names a nearest match

**Decided 2026-11-10 and 2026-11-12** (Ryan).

## Problem

The taxonomy the tool holds is a snapshot of Volta's draft (2026-10-15), and it has no item for many options the
wall builder offers: most stud sizes and spacings, some insulation thicknesses, ICF forms. A cost that silently
disappears for those walls would make the tool useless for them.

## Decision

Every wall the wall builder can produce is costed, for all five wall types. Each wall-builder option has a row in
`data/cost/taxonomy-lookup.yaml` giving the taxonomy ID to ask for: an exact match, or the nearest item that exists
with a sentence saying what it stands in for. "Not costed" remains only as a backstop for something missed.

> "for now we need to assume the a wall will always be costs, but I agree it's prudent to have some sort of error
> handling in case we miss something."
>
> "we must cost double-stud, service-wall, steel and ICF walls ... these are examples where we may not have specific
> costs and have to roll up to something close."

A wall is costed for exactly the layers the wall builder lets a builder choose for its type, which are the layers
the RSI calculation counts.

## Alternatives considered

- Mark walls with a missing item as not costed. Rejected by Ryan's call above.
- Invent taxonomy IDs for the missing items. Rejected: the cost system would not know them.

## Consequences

- A nearest match is the tool's choice and lives in a data file a person can read; it is distinct from the cost
  system drawing an answer from something close (ADR 0007). The record keeps the two apart.
- Each nearest row is a judgement to be checked line by line, and a request to Volta to add the item.
- When a newer taxonomy arrives, the snapshot file is replaced and the ID test names every row that changed.

## Amended 2026-12-17: every option has its own item, no nearest matches

Ryan, 2026-12-11: no stand-ins. BEA's measures list sent to Volta that day gives every option the tool offers its
own item, proposing new IDs in the taxonomy's pattern where the draft has none. The lookup is now checked against
that list (`data/cost/reference/ecp-measures-2026-12-11-ids.json`), with each item's takeoff unit, and every row is
an exact match. The nearest kind and the placeholder-ID kind the cost tab design proposed are both gone. A wall is
still always costed; the second alternative above (inventing IDs) is what the measures list now does, openly, as
proposals for Volta to curate.
