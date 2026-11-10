---
adr: 0001
status: accepted
governs: []
enforced_by: []
last_verified: 2026-11-10
---
# 0001 — Fresh build, with the prototype as reference

**Decided 2026-11-10** (Ryan).

## Problem

Working prototypes of the cost layer exist on `origin/cost-ui-2` (and a local Capability 3 branch). They were written
quickly by agents over about seven working days. They run and have tests, but the person responsible for the tool
does not understand them well enough to stand behind their calculations, and their reasoning lives in documents
outside this repository.

## Decision

The production cost layer is written fresh on `dev`. The prototype is read for what the tool should do and why.
No code is merged, cherry-picked or copied from it. Its tests state design intent and are re-derived where they agree
with current direction.

> "my inclination is to use the prototype as reference. it's not complicated code and I'm not worried about the cost
> or time required--as long as it is clean, well-documented, and easy to navigate and maintain."

## Alternatives considered

- Harden the prototype in place. Rejected: it keeps code nobody has reviewed line by line.

## Consequences

- Features that already work are built a second time.
- "Production-ready" is judged on the calculations: a written method, checked, with tests that show the code follows it.
- Modules are deep: a small interface hiding the behaviour, so each module and each seam can be understood on its own.
