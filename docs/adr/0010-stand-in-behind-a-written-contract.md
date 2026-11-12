---
adr: 0010
status: accepted
governs:
  - docs/cost-system-contract.md
  - docs/cost-system-contract/
  - src/costSystemStandIn/
  - src/costSystem/transport.js
enforced_by:
  - src/costSystemStandIn/contractSuite.js
  - src/costSystemStandIn/standIn.test.js
last_verified: 2026-11-12
---
# 0010 — The stand-in is its own module, behind a written contract

**Decided 2026-11-10** (Ryan).

## Problem

Until the cost system's API exists, something has to answer in its place. If that stand-in is mixed into the code
that will survive, removing it later means untangling it, and what the tool assumes of the API is written nowhere
Volta can read.

## Decision

What the tool sends and needs back is written in `docs/cost-system-contract.md`, with example request and response
files, each point marked as from D1, from Volta's draft, or BEA's placeholder. The stand-in is a separate module
that only answers as the contract says. The client reaches it through one wiring file.

> "making that stand-in its own module? that way we can tell Volta exactly what we need or are assuming from the API
> and it can be easily disentangled"

The contract is stated as a test suite that runs against the stand-in today and can be pointed at the real API.

## Alternatives considered

- Keep the stand-in inside the client. Rejected: the assumptions end up scattered through code that survives.

## Consequences

- Retiring the stand-in is deleting its folder and changing `src/costSystem/transport.js`.
- The contract is the single home of the assumed schema (ADR 0003). No other file restates it.
- The stand-in's numbers are invented placeholders; no sourced price row goes in it.
