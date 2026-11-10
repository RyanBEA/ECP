# CONTEXT.md — ECP tool vocabulary

The words this codebase uses, with one meaning each. Read it before reading code; add to it when a design
introduces a term. If a word is listed under "Avoid", do not use it in code, comments, tests or user text.
Started 2026-11-10 from the framing and first design conversations for the cost layer.

## The thirty-word pitch

The ECP Calculator tells a builder whether a house design earns enough Energy Conservation Points for a Tier of the
building code. The cost layer adds what that design costs against a baseline house.

## Code and compliance

- **Tier.** A level of energy performance in the building code (Tier 2 needs 10 points, Tier 3 needs 20). Always
  capitalized, always numeric. _Avoid:_ any other use of "tier".
- **Energy Conservation Points (ECP).** The prescriptive points method of NBC 2020 Subsection 9.36.8.
  _Avoid:_ "ECP points".
- **Category.** One group of point-earning options as the code tabulates them (above-ground walls, below-grade walls,
  windows and doors, airtightness, ventilation, water heating, heated volume).
- **Card.** The on-screen control for one category. A category is the code's idea; a card is the tool's.
- **Pick.** The option a builder has chosen on a card.
- **Unpicked card.** A card with no pick. For points it earns nothing. For cost it means the selected baseline's pick
  (ADR 0006).

## The cost layer

- **Capability 1 / 2 / 3.** The three things the cost layer does: (1) price a design against a baseline, (2) find the
  cheapest package that reaches a Tier, (3) the performance doorway. _Avoid:_ "phase", "mode".
- **Cost system.** The external service that stores construction costs and serves them through an API. Every cost
  figure in the tool comes from it (ADR 0003). _Avoid:_ "the database", "the API" alone.
- **Stand-in.** A local substitute that answers in the cost system's assumed schema until the real API exists.
  Its numbers are placeholders.
- **Cost-system seam.** The path from the request sent to the cost system through to what the builder sees. It must be
  possible to follow it end to end.
- **This design.** The house the builder has described on the Points tab. _Avoid:_ "proposed house", "yours".
- **Baseline.** The house this design is compared against. The builder selects which baseline; what each baseline
  contains is built in. _Avoid:_ "reference house" (that is a performance-path term).
- **House details.** The facts both houses share: type, storeys, footprint, storey height, glazing, foundation.
- **Quantity.** An amount the tool works out from the house details (for example square feet of opaque wall).
  Quantities are never sent to the cost system.
- **Unit cost.** A cost per unit returned by the cost system for one item.
- **Item.** One thing the tool asks the cost system to price, named by a taxonomy ID (for example one wall layer).
- **Difference.** This design's cost minus the baseline's, per category and for the whole house. The tool shows
  differences, not absolute prices.
- **Package.** One complete set of picks for a house that reaches the target Tier (Capability 2).

## Kinds of data

Every value in a cost calculation is exactly one of these five. The record of a costed house labels each value with
its kind.

- **User.** Defined or selected by the builder.
- **Sent.** Sent to the cost system.
- **Returned.** Returned by the cost system.
- **Calculated.** Worked out by the tool from other values.
- **Built in.** A value or rule fixed inside the tool: what a baseline contains, house defaults, which layers a wall
  gets, the lookup from a layer to a taxonomy ID, rounding. Built-in values live in readable data files (ADR 0004).

- **Record (of a costed house).** A machine-readable account of one costing: every input, transformation and output.
  Never shown to builders (ADR 0005).

## Environments

- **dev.** The local branch where cost-layer work happens. Never pushed.
- **staging.** The branch and the hosted test site.
- **main.** Production, ecp.baselineenergy.ca.

## Flagged ambiguities

- **Storeys.** The Points tab counts total levels for heated volume. The cost house details need above-ground storeys
  only, because the foundation wall is counted separately. The two need different words; not settled.
- **A wall picked by RSI only.** Whether the tool supplies an assembly for that RSI or the cost system answers for
  the RSI is not known until the cost system's API exists.
