---
adr: 0002
status: accepted
governs: []
enforced_by: []
last_verified: 2026-11-10
---
# 0002 — Three environments; dev is never pushed

**Decided 2026-11-10** (Ryan).

## Problem

`main` deploys to production automatically. The repository is public. Cost-layer work needs somewhere to happen and
somewhere to be tried in a browser, without reaching builders early.

## Decision

Three environments and no others: `dev` is a local branch that is never pushed; `staging` is pushed to a hosted test
site; `main` is production. `main` receives no cost-layer code until the cost system's API exists.

> "we only need a local dev, remote staging (railway), and remote prod (also railway)."

## Alternatives considered

- Long-lived feature branches on the remote, as the prototypes used. Rejected: they multiplied and none was the
  agreed place to work.

## Consequences

- Unpushed work on `dev` has no copy on the remote. On the development server it is covered by the nightly offsite backup of `/opt`, so up to a day of work is at risk.
- Anything pushed to `staging` is public, so licensed price data can never be committed.
- A builder who ignores costing sees the tool exactly as it is on `main`.
