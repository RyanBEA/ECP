---
adr: 0005
status: accepted
governs:
  - src/costing/engine.js
  - src/costing/values.js
  - src/costing/records/
  - scripts/costRecord.js
enforced_by:
  - src/costing/costHouse.test.js
last_verified: 2026-11-12
---
# 0005 — Every costed house has a machine-readable record

**Decided 2026-11-10** (Ryan).

## Problem

To check a figure on the screen, someone has to rebuild it from the inputs. Without help that means repeating the
calculation by hand from raw cost-system responses.

## Decision

The tool can produce a machine-readable record (JSON) of any costed house: every input, every transformation and every
output, each value labelled with its kind (user, sent, returned, calculated, built in). Builders never see it.

> "a core source of truth in the application for development and maintenance."

## Alternatives considered

- An Excel export of a cost figure first. Deferred: useful for checking and possibly for builders, but it is a
  user-facing feature that needs its own decision. It would be derived from the record.

## Consequences

- A figure on the screen can always be reproduced from its record.
- Saved records can serve as fixed test cases.
- Anything shown to a builder that is derived from costs should be derivable from the record.
