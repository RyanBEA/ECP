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
- **Stand-in.** The module (`src/costSystemStandIn/`) that answers in place of the cost system until its API
  exists, exactly as the contract says, from a table of invented unit costs. It is the one module meant to be
  deleted (ADR 0010).
- **Contract.** The written statement of what the tool sends to the cost system and needs back
  (`docs/cost-system-contract.md`), each point marked as from D1, from Volta's draft, or BEA's placeholder. It is
  the document Volta is shown.
- **Cost system client.** The tool's side of the cost-system seam (`src/costSystem/`): one function,
  `getUnitCosts`. It survives the arrival of the real API.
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

## Walls and layers

- **Layer.** One costed part of a wall: framing, cavity insulation, continuous insulation, sheathing, cladding,
  interior finish, and so on. A wall is costed for exactly the layers the wall builder lets a builder choose for
  its type (ADR 0011).
- **Layer slot.** The kind of layer, with an instance number where a wall has two of a kind (a double stud's
  outer and inner framing). Two houses are compared slot by slot.
- **Layer rule.** A rule that adds a layer the builder never chooses (strapping over thick exterior
  insulation). Rules live in `data/cost/layer-rules.yaml`.
- **RSI level.** One of the effective-RSI values in the code's points table for above-ground walls, plus the
  2.97 minimum.
- **Assumed wall.** The wall the tool assumes for an RSI level when a wall is picked by RSI only
  (`data/cost/assumed-walls.yaml`, ADR 0008). _Avoid:_ "assumed assembly".
- **Rim joist.** The band of wall at each floor line. It is counted as wall area (methodology M1).
- **Made of.** The breakdown of a difference into its layers: what changed between the two houses and what each
  change costs.

## Matching and answering

- **Measures list.** The items BEA sent Volta on 2026-12-11, one per option the tool offers, each with its takeoff
  unit; the tool is checked against its IDs (`data/cost/reference/ecp-measures-2026-12-11-ids.json`). Some IDs
  are BEA proposals Volta has yet to curate. It replaced the taxonomy snapshot of 2026-10-15, which is kept
  beside it as a dated record. _Avoid:_ "Volta's catalogue".
- **Exact match.** How an option is tied to the item asked for in `data/cost/taxonomy-lookup.yaml`: every option
  has its own item on the measures list, so every match is exact. There are no nearest matches or stand-in items
  (Ryan, 2026-12-11).
- **Drawn from.** What the cost system based an answer on when it had no data for the exact item asked (for
  example 2.5 in of XPS drawn from all XPS of 2 in and over). Drawn from is the cost system's doing, never the
  tool's (ADR 0007).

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
- **A wall picked by RSI only.** Resolved in the tool for now, through the assumed walls (ADR 0008). Whether that
  stays or moves to the cost system is decided when its API exists.
