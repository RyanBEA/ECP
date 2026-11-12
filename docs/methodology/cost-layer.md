# Cost layer methodology

How the ECP Calculator works out a cost difference. Each formula has a number (M1 to M4) that the code,
the tests and the record of a costed house cite. Formulas are few on purpose: values are checked in
`data/cost/*.yaml`, formulas are checked here.

Status: written 2026-11-12 for piece 1 (above-ground walls, single detached houses). Checked by Ryan: 2026-11-12, no changes.

Every dollar figure below uses invented placeholder unit costs. They show the arithmetic, not real prices.

## The worked house

Used in every formula below. All values are the built-in defaults for a single detached house
(`data/cost/house-defaults.yaml`); a builder can change any of them.

| House detail | Value |
|---|---|
| Above-ground storeys | 2 |
| Footprint | 33 ft x 30 ft |
| Storey height | 9 ft |
| Glazing fraction | 0.17 |
| Rim joists | 2, each 1 ft high |

This design's wall: 2x6 studs at 16 in, R24 batt, 2 in XPS, 7/16 in OSB, vinyl siding, 1/2 in drywall.
The baseline (Typical Tier 2) is the same wall with 1 in XPS.

## M1 Opaque wall area

All lengths in feet, all areas in square feet. Nothing is converted to metric and nothing is rounded.

```
perimeter    = 2 x (footprint length + footprint width)
storey wall  = perimeter x storeys x storey height
rim joists   = perimeter x rim joist count x rim joist height
openings     = storey wall x glazing fraction
opaque wall  = storey wall + rim joists - openings
```

Worked:

| Step | Working | Result |
|---|---|---|
| perimeter | 2 x (33 + 30) | 126 ft |
| storey wall | 126 x 2 x 9 | 2,268 sq ft |
| rim joists | 126 x 2 x 1 | 252 sq ft |
| openings | 2,268 x 0.17 | 385.56 sq ft |
| opaque wall | 2,268 + 252 - 385.56 | 2,134.44 sq ft |

What M1 assumes:

- Rim joists count as wall area (Ryan, 2026-11-12).
- Rim joists have no openings, so the glazing fraction applies to the storey wall only.
- Rim joist area is costed as the same wall, with every layer's unit cost. This is a rougher fit for an
  ICF or double-stud wall, whose rim joist is not built like the wall.
- The rim joist count and height are house details with built-in defaults. Both defaults are placeholders.
- The house is a rectangle with four exposed sides. Party walls do not arise for a single detached house.
- A half storey scales linearly: 1.5 storeys is 1.5 times the storey wall of one.
- The glazing fraction covers windows and doors together; they are not separated in this piece.

## M2 Cost of a wall

Every wall layer is costed per square foot of opaque wall, including each row of framing.

```
layer cost = unit cost of the layer's item x opaque wall
wall cost  = sum of the layer costs
```

The unit cost is the `amount_overall` the cost system returns for the item. Material and labour amounts
are kept in the record and not used.

Worked, with placeholder unit costs in $ per sq ft:

| Layer | This design | Typical Tier 2 |
|---|---|---|
| Vinyl siding | 4.05 | 4.05 |
| 1x3 strapping | 0.95 | none |
| Continuous insulation | 2.90 (2 in XPS) | 1.60 (1 in XPS) |
| 7/16 in OSB | 0.85 | 0.85 |
| 2x6 framing at 16 in | 3.50 | 3.50 |
| R24 batt | 1.60 | 1.60 |
| 6 mil poly | 0.23 | 0.23 |
| 1/2 in drywall | 1.65 | 1.65 |
| **Total per sq ft** | **15.73** | **13.48** |
| **x 2,134.44 sq ft** | **$33,574.74** | **$28,772.25** |

## M3 Difference

```
category difference = this design's cost - the baseline's cost
house difference    = sum of the category differences
```

Both are kept exact. A design that costs less than the baseline has a negative difference.

Worked: $33,574.74 - $28,772.25 = **$4,802.49**. With one category in this piece, the house difference is
the same figure.

What the difference is made of. For each layer, (this design's unit cost - the baseline's unit cost) x
opaque wall. A layer one house has and the other does not counts in full. The parts add up to the category
difference.

| Layer | Unit difference | x 2,134.44 sq ft |
|---|---|---|
| Continuous insulation, 1 in to 2 in XPS | +1.30 | +$2,774.77 |
| Strapping, none to 1x3 | +0.95 | +$2,027.72 |
| All other layers | same | $0 |
| **Total** | **+2.25** | **+$4,802.49** |

## M4 Rounding for display

```
displayed figure = the exact figure rounded to the nearest rounding unit
                   a figure exactly half way rounds away from zero
```

The rounding unit is a built-in value (`data/cost/settings.yaml`), $500 while costs are placeholders.
Rounding is applied once, to a figure about to be shown. A rounded figure is never used in another
calculation, and no intermediate value is rounded.

Before the rounding step, the figure is taken to the nearest cent, so that arithmetic noise far smaller
than a cent cannot move a figure off an exact half-way point. This applies only to deciding the displayed
figure: the exact figure is kept unchanged in the record and in every sum.

Worked: $4,802.49 is shown as **+$5,000**. Other cases: $4,235.49 shows $4,000; $750 shows $1,000;
-$750 shows -$1,000; $250 shows $500.

## Rules that are not formulas

These decide what goes into the formulas. Each is data or a short piece of code that applies data.

**Which layers a wall has.** A wall is costed for exactly the layers the wall builder lets a builder choose
for that wall type, which are also the layers the RSI calculation counts.

| Wall type | Layers |
|---|---|
| Single stud, wood | framing; cavity insulation; continuous insulation if any; sheathing; cladding; interior finish |
| Double stud, wood | outer framing; outer cavity fill; gap fill between the rows; inner framing; inner cavity fill; sheathing; cladding; interior finish. No continuous insulation. |
| Service wall (added to single or double stud) | the primary wall without its interior finish and without continuous insulation, plus: interior layer; service framing; service cavity insulation; one interior finish |
| Steel frame | steel framing; cavity insulation; continuous insulation if any; sheathing; cladding; interior finish |
| ICF | the form and core as one item; cladding; interior finish |

- A double stud's three fills are the wall builder's one fill material. Each cavity fill is as deep as its
  stud; the gap fill is the plate depth less the two stud depths. Depths are sent in inches, converted from
  the wall builder's millimetres without rounding.
- Sheathing and cladding not chosen take the wall builder's defaults for the wall type. The interior finish
  is the 1/2 in drywall the RSI calculation assumes.

**Layers added by rule** (`data/cost/layer-rules.yaml`).

| Rule | Adds | Applies to |
|---|---|---|
| Vapour barrier | 6 mil poly | wood and steel framed walls, always. Not ICF. |
| Strapping | 1x3 at 16 in | wood and steel framed walls with 1.5 in or more of exterior continuous insulation. Not ICF. |

A service wall's interior layer and a double stud's gap fill are not exterior continuous insulation and
never trigger the strapping rule.

**A wall picked by RSI only** is replaced by the wall assumed for that RSI level
(`data/cost/assumed-walls.yaml`) and costed like any built wall.

**An unpicked card** takes the selected baseline's pick, so it adds nothing to the difference.

**Which item is asked for.** Each layer is matched to one taxonomy ID in `data/cost/taxonomy-lookup.yaml`.
Where the taxonomy snapshot has no item for a wall builder option, the row names the nearest item that
exists and says so.

**Costs are used as returned.** The tool does not adjust a unit cost. That holds when the item asked for
is a nearest match, and when the cost system drew its answer from something close (for example 2.5 in of
XPS answered from all XPS of 2 in and over). Two different options can therefore cost the same.

**When a wall cannot be costed.** This is a backstop for something missed, not an expected result. The
category is marked not costed with the reason, has no difference, and is left out of the house difference.
