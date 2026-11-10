# Architecture Decision Records

One file per decision, `NNNN-short-slug.md`, numbered in the order they were made. An ADR records why the code is
shaped the way it is: the problem, the decision, what else was considered, and what the decision costs. ADRs cover
code in this repository only.

## Header

Every ADR starts with YAML between `---` lines:

```yaml
---
adr: 0004
status: accepted            # accepted | proposed | superseded | amended
superseded_by: []           # ADR numbers, when status is superseded
governs: []                 # paths or globs the decision constrains
enforced_by: []             # tests that would fail if the decision were broken
last_verified: 2026-11-10   # date someone last read the ADR against the code and found them in agreement
---
```

- `governs` and `enforced_by` are empty until the code a decision constrains exists. Fill them in as part of the work
  that builds that code. An accepted ADR with nothing in `enforced_by` holds by convention only; that is worth fixing.
- `last_verified` is not the decision date and is not bumped when editing prose.
- A decision is someone's only with their words. Quote them.

## Writing a new one

Copy the header, then: Problem, Decision, Alternatives considered, Consequences. Keep it to a page.
