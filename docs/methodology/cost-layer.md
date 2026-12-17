# Cost layer methodology

How the ECP Calculator works out a cost difference. Each formula has a number (M1 to M4) that the code,
the tests and the record of a costed house cite. Formulas are few on purpose: values are checked in
`data/cost/*.yaml`, formulas are checked here.

Status: written 2026-11-12 for piece 1 (above-ground walls, single detached houses). Checked by Ryan: 2026-11-12, no changes.
Piece 2 (the Cost tab) revises M1 and M4 and adds M5 to M10: drafted and checked by Ryan 2026-12-17 (door area, rim
joists corrected to framed floors, HRV size class).
Piece 1's worked house and figures below are unchanged; piece 2 has its own worked house (section "Piece 2").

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
| 1/2 in drywall | 1.65 | 1.65 |
| **Total per sq ft** | **15.50** | **13.25** |
| **x 2,134.44 sq ft** | **$33,083.82** | **$28,281.33** |

6 mil poly is not priced (Ryan, 2026-12-17); it is in both houses, so no difference changes.

## M3 Difference

```
category difference = this design's cost - the baseline's cost
house difference    = sum of the category differences
```

Both are kept exact. A design that costs less than the baseline has a negative difference.

Worked: $33,083.82 - $28,281.33 = **$4,802.49**. With one category in this piece, the house difference is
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

## Piece 2: every category, from house choices

Checked by Ryan, 2026-12-17. In piece 2 the builder never types a dimension. They answer house
type, storeys above ground, size (under 2,000 sq ft or 2,000 sq ft and over), windows (fewer, typical, more)
and foundation (basement, crawl space, slab); each combination names one stored house in
`data/cost/house-defaults.yaml`. Every dimension below is a placeholder until Volta's archetypes arrive.

### The piece 2 worked house

Single detached, two storeys, under 2,000 sq ft, typical windows, basement.

| Stored house detail | Value |
|---|---|
| Footprint (frontage x depth) | 33 ft x 30 ft (floor area above ground 1,980 sq ft) |
| Party walls | 0 |
| Storey height | 9 ft |
| Rim joist height | 1 ft |
| Basement wall height | 8 ft |
| Exterior doors | 2 |
| Bedrooms | 3 |
| Water heater tank | 50 gal |
| Window fraction, typical band | 0.195 (fewer 0.14, more 0.25; the values Capability 3 models) |
| Area per door | 20 sq ft (built in) |

### M1 Opaque wall area, revised

```
exposed perimeter = 2 x (frontage + depth) - party walls x depth
storey wall       = exposed perimeter x storeys x storey height
rim joist count   = framed floor assemblies: storeys (basement or crawl space), storeys - 1 (slab), 1 (mini-home)
rim joists        = exposed perimeter x rim joist count x rim joist height
openings          = storey wall x the windows band's fraction
opaque wall       = storey wall + rim joists - openings
```

Changes from piece 1: party walls take their length off the perimeter; the band's fraction replaces a typed
glazing fraction; the rim joist count is the number of framed floor assemblies, since a rim joist is the outside
of a framed floor and a slab is not one (Ryan, 2026-12-17). Worked:

| Step | Working | Result |
|---|---|---|
| exposed perimeter | 2 x (33 + 30) - 0 x 30 | 126 ft |
| storey wall | 126 x 2 x 9 | 2,268 sq ft |
| rim joists | 126 x 2 x 1 | 252 sq ft |
| openings | 2,268 x 0.195 | 442.26 sq ft |
| opaque wall | 2,268 + 252 - 442.26 | 2,077.74 sq ft |

### M5 Window and door quantities

```
door area   = exterior doors x area per door
window area = openings (M1) - door area
doors       = exterior doors
```

Windows are costed per sq ft of window area, doors per door. A data check rejects any stored house whose
openings, at the smallest band, are not larger than its door area. Worked: door area 2 x 20 = 40 sq ft;
window area 442.26 - 40 = **402.26 sq ft**; doors **2**.

### M6 Below-grade wall area

```
below-grade wall = exposed perimeter x basement wall height
```

None on a crawl space or a slab: a crawl space is taken as vented, with no insulated wall, and its exposed
floor is out of scope (Ryan, 2026-12-17). A mini-home sits on a crawl space. Each layer of the assumed below-grade wall for the picked RSI level is costed
per sq ft of this area, as M2 does above ground. Worked: 126 x 8 = **1,008 sq ft**.

### M7 Items costed once per house

| Category | Quantity | Context sent with it |
|---|---|---|
| Airtightness | untested: nothing; tested: air sealing and 1 blower door test, each 1 per house | air sealing: the picked ACH50 (`ach50_target`); the test: none |
| Ventilation | 1 HRV | its SRE, and its size class: the smallest class (30, 45, 75 L/s) at or above the maximum in NBC Table 9.32.3.3 for the house's bedrooms (1: 24, 2: 28, 3: 32, 4: 38, 5: 45 L/s) |
| Water heating | 1 heater, plus 1 of each of its parts | EF or UEF, tank size (none for tankless); a fuel-fired heater is propane; venting: storage or tankless |

Worked: 3 bedrooms, maximum 32 L/s, so the **45 L/s** class; a **50 gal** tank.

A water heater part the cost system has no estimate for counts as $0, and the record says so; it does not make
water heating "Not costed" (Ryan, 2026-12-17: "it depends on what the cost system has").

### M8 Material and labour

```
if the cost system returns material and labour, neither negative, and material + labour > 0:
    material share = returned material / (returned material + returned labour)
    material       = overall x material share
    labour         = overall - material
otherwise: no split
```

The overall amount stays the unit cost (M2); M8 only divides it. The returned medians need not add up to the
overall, so they are used only for their shares. A category has a split only when every item in it, in both
houses, has one. Worked, placeholder: overall 2.90, material 1.80, labour 1.40; share 0.5625; material
**1.63125**, labour **1.26875** per sq ft.

### M4 Rounding for display, revised

M4 now applies to the **headline** (the house difference) only. Every other dollar figure that is part of a
sum is rounded by M9, so that what is shown adds up to a figure already shown. Per-unit figures are shown to
the cent and are not part of any sum.

### M9 Rounding that adds up

For a list of figures that must add up to a figure already shown:

```
1. take each figure to the cent
2. round each down (towards minus infinity) to the rounding unit
3. add one unit to the figures with the largest remainders until the list adds up to the shown figure
   (ties: the larger exact figure in absolute terms first, then list order)
```

Every figure ends within one unit of its exact value. Used for: the categories against the headline (the
rounding unit, $500 today); and, inside an opened category, the "made of" rows and the material and labour pair
against the category's difference as that opened view shows it.

**Inside an opened category the unit is $50** (Ryan, 2026-12-17; `detail_rounding_unit_dollars` in
`data/cost/settings.yaml`), so a row's total sits near its own per-unit figure. In an opened category:

- the difference is the exact difference rounded to the nearest $50 by M4 (a half rounds away from zero);
- the baseline's total is rounded to the nearest $50, and this design's total is that plus the shown difference,
  so this design's total can be up to $75 (one and a half units) from exact;
- the made-of rows add up, by M9 at $50, to that $50 difference, and the material and labour pair likewise.

The category's line in the list stays at the $500 unit and still adds up to the headline, so an opened
category's difference may differ from its line in the list.

Worked, unit $500, three categories of +$4,802.49, +$1,210.00 and +$620.00 (exact headline $6,632.49, shown
by M4 as +$6,500): rounded down, $4,500, $1,000 and $500 (remainders $302.49, $210.00, $120.00) make $6,000.
One unit goes to the largest remainder: **+$5,000, +$1,000, +$500**, which add up to +$6,500.

The rest of the record's `display` section is built the same way, from the record and nothing else (formula `M9` in
the record names every figure made this way):

- **Categories against the headline.** Every costed category's exact difference is a figure in the list; the target
  is the headline shown by M4. A category the design leaves unpicked has an exact difference of 0 and stays 0.
- **Share.** A category's share is its absolute exact difference over the sum of the absolute exact differences of the
  costed categories, so mixed signs never divide by zero. When that sum is 0 every share is 0 and no bar is drawn.
  A decrease is drawn hollow.
- **Made-of rows.** Only rows that are not the same in both houses, largest absolute exact first. The target is the
  category's shown figure. Rows that are the same are listed without figures.
- **Material and labour.** The exact material difference and labour difference of the category (each house's M8
  totals subtracted), against the category's shown figure; shown only when every item in both houses has a split.
- **Per-unit figures** (a row's unit difference, the own-price editor's prices) are taken to the cent and part of no
  sum. The counts (things picked and costed, own prices in use) are whole numbers.

### M10 Heated volume of a stored house

```
heated volume = floor area above ground x storey height
              + footprint x basement wall height (basement only)
```

Used only by the check that Typical Tier 2 reaches 10 points for every stored house. A vented crawl space is not
counted. Worked: 1,980 x 9 + 990 x 8 = 25,740 cu ft =
**728.87 m³** (x 0.0283168).

## Rules that are not formulas

These decide what goes into the formulas. Each is data or a short piece of code that applies data.

**Which layers a wall has.** A wall is costed for exactly the layers the wall builder lets a builder choose
for that wall type, which are also the layers the RSI calculation counts.

| Wall type | Layers |
|---|---|
| Single stud, wood | framing; cavity insulation; continuous insulation if any; sheathing; cladding; interior finish |
| Double stud, wood | plates; outer framing; outer cavity fill; gap fill between the rows; inner framing; inner cavity fill; sheathing; cladding; interior finish. No continuous insulation. |
| Service wall (added to single or double stud) | the primary wall without its interior finish and without continuous insulation, plus: interior layer; service framing; service cavity insulation; one interior finish |
| Steel frame | steel framing; cavity insulation; continuous insulation if any; sheathing; cladding; interior finish |
| ICF | the form and core as one item; cladding; interior finish |

- A double stud's three fills are the wall builder's one fill material. Each cavity fill is as deep as its
  stud and is asked for as a stud-cavity item; the gap fill is the plate depth less the two stud depths and is
  asked for as the continuous-insulation item of the same material. The wide plates are their own item. Depths are sent in inches, converted from
  the wall builder's millimetres without rounding.
- Sheathing and cladding not chosen take the wall builder's defaults for the wall type. The interior finish
  is the 1/2 in drywall the RSI calculation assumes.

**Layers added by rule** (`data/cost/layer-rules.yaml`).

| Rule | Adds | Applies to |
|---|---|---|
| Strapping | 1x3 at 16 in | wood and steel framed walls with 1.5 in or more of exterior continuous insulation. Not ICF. |

A service wall's interior layer and a double stud's gap fill are not exterior continuous insulation and
never trigger the strapping rule.

**A wall picked by RSI only** is replaced by the wall assumed for that RSI level
(`data/cost/assumed-walls.yaml`) and costed like any built wall.

**An unpicked card** takes the selected baseline's pick, so it adds nothing to the difference.

**Which item is asked for.** Each layer, and each option of the other cards, is matched to its own item in
`data/cost/taxonomy-lookup.yaml`, by its ID and takeoff unit on the measures list BEA sent Volta on 2026-12-11
(`data/cost/reference/`). Every match is exact: no option asks for another option's item (Ryan, 2026-12-11).
A below-grade wall is costed as the layers of the wall assumed for its RSI level
(`data/cost/assumed-foundations.yaml`); a water heater's parts are in `data/cost/water-heater-parts.yaml`.

**Costs are used as returned.** The tool does not adjust a unit cost. That holds when the cost system drew
its answer from something close (for example 2.5 in of
XPS answered from all XPS of 2 in and over). Two different options can therefore cost the same.

**When a wall cannot be costed.** This is a backstop for something missed, not an expected result. The
category is marked not costed with the reason, has no difference, and is left out of the house difference.
