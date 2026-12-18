# The ECP cost layer: modules, seams and the record

How the ECP Calculator asks a cost system for prices and turns the answers into the figures a builder sees. Written for Volta Research, whose cost system API will take the place of the stand-in described here. Branch `dev`, December 2026.

**Every price in this document is an invented placeholder** from the stand-in. None of them is a real cost.

## 1. Deep modules, and why

The cost layer is a few modules, each with a small interface that hides how it works. Anyone checking the tool should be able to follow every interface and every seam between modules (what goes in and what comes out) without reading the insides.

That is how the figures can be trusted: if each seam is plain and every figure can be traced across them, checking the tool means checking the seams, the data and the formulas, not the front-end code.

## 2. The loop: one costing, start to finish

Costing sits in the middle and works twice: once to turn the builder's choices into a question for the cost system, and once to turn the answer into costs. Modules are numbered 1 to 4, the seams between them A to C, and the steps i to viii.

```mermaid
sequenceDiagram
    box rgb(240,237,244) BEA: the ECP tool
        participant Tab as 1 · A tab<br/>(the Cost tab)
        participant Costing as 2 · Costing<br/>src/costing/
        participant Client as 3 · The client<br/>src/costSystem/
    end
    box rgb(247,238,230) Volta
        participant API as 4 · Volta's cost system API<br/>(today: a stand-in)
    end
    Note over Tab,Costing: Seam A
    Tab->>Costing: i · the builder's choices<br/>costHouse({ houseDetails, designPicks, baselineId, ownPrices })
    Note over Costing: ii · Prepare the question<br/>resolve both houses' picks<br/>turn each pick into items<br/>name each item by target ID<br/>work out the quantities<br/>(reads data/cost/*.yaml)
    Note over Costing,Client: Seam B
    Costing->>Client: iii · target IDs + context, no quantities<br/>getUnitCosts(items)
    Note over Client,API: Seam C
    Client->>API: iv · the request, one per house and category<br/>{ region, year, construction_context, targets }
    API-->>Client: v · a unit cost per target<br/>overall, material and labour, or no estimate
    Client-->>Costing: vi · the same costs, passed through
    Note over Costing: vii · Do the arithmetic<br/>unit cost × quantity, per item<br/>add up each house<br/>this design − the baseline<br/>round for display
    Costing-->>Tab: viii · the record<br/>(inputs, formulas and costs)
```

Six of the eight steps cross a seam: i and viii cross seam A, iii and vi cross seam B, iv and v cross seam C. Steps ii and vii cross nothing: they are costing's own work, before and after the round trip. The client only relays: it adds the region, year and construction context on the way out and passes the answer back as it came.

The two houses are this design (what the builder picked on the Points tab) and a baseline (Code minimum or Typical Tier 2). Costing covers six categories: above-ground walls, below-grade walls, windows and doors, airtightness, ventilation and water heating. Heated volume earns points but is not costed.

## 3. The modules

| # | Module | Where | Interface | Owner |
|---|---|---|---|---|
| 1 | A tab | `src/components/cost/` | Calls `costHouse` and draws the record's `display` section. Does no cost arithmetic. | BEA |
| 2 | Costing | `src/costing/` | `costHouse({ houseDetails, designPicks, baselineId, ownPrices })` → `Promise<record>` | BEA |
| 3 | The client | `src/costSystem/` | `getUnitCosts(items)` → `Promise<{ request, response, entries }>` | BEA |
| 4 | The cost system | today `src/costSystemStandIn/` | `answer(request)` → `Promise<{ estimates }>` | Volta (the stand-in is BEA's, temporary) |

`src/structure.test.js` fails the test run if a module reaches where it should not: costing never imports a screen or the stand-in, the client imports nothing from costing, and only `src/costSystem/transport.js` imports the stand-in.

## 4. Each seam, with examples

The examples come from the worked example (`src/costing/records/worked-example.record.json`): an above-ground wall of 2x6 at 16 in, R24 batt, 2 in XPS, 7/16 in OSB and vinyl siding, compared with Typical Tier 2's wall. The worked example uses a fixed test house with 2,134.44 sq ft of opaque wall; the stored single detached house in the Seam A example below has 2,077.74.

### Seam A: a tab and costing

**Down (step i):** the house, the picks and the baseline.

```json
{ "houseDetails": { "houseType": "singleDetached", "storeys": 2, "sizeBand": "under2000",
                    "windowsBand": "typical", "foundation": "basement" },
  "designPicks": {
    "aboveGroundWalls": { "kind": "built", "wall": {
      "wallType": "wood", "assemblyType": "single", "studSpacing": "16\"",
      "cavityMaterial": "Fiberglass Batt", "cavityType": "2x6 R24",
      "contInsType": "XPS", "contInsThickness": "2\"",
      "sheathingId": "osb_11", "claddingId": "vinyl_siding" } },
    "windowsDoors": { "u": 1.22 },
    "ventilation": { "sre": 75 } },
  "baselineId": "typicalTier2",
  "ownPrices": [] }
```

A category the builder did not pick takes the baseline's pick. `ownPrices` holds prices a builder typed in place of the cost system's; it is usually empty.

**Up (step viii):** one thing, the record of the costed house (section 6). If the cost system cannot be reached, `costHouse` rejects with `CostSystemUnreachableError` and there is no partial record.

### Seam B: costing and the client

**Down (step iii):** one item per thing to be priced, named by its target ID, with the unit it is priced in and, where it might matter to the price, a `context`. Never a quantity.

```json
[ { "itemId": "wall.cladding.vinyl_siding",            "takeoffUnit": "per_sqft_wall" },
  { "itemId": "wall.strapping.1x3_16oc",               "takeoffUnit": "per_sqft_wall" },
  { "itemId": "wall.continuous_insulation.xps_iv_2in", "takeoffUnit": "per_sqft_wall" },
  { "itemId": "wall.sheathing.waferboard_osb_7_16in",  "takeoffUnit": "per_sqft_wall" },
  { "itemId": "wall.framing.stud_2x6_16oc",            "takeoffUnit": "per_sqft_wall" },
  { "itemId": "wall.cavity_insulation.r24_batt_2x6",   "takeoffUnit": "per_sqft_wall" },
  { "itemId": "wall.interior_finish.gypsum_1_2in",     "takeoffUnit": "per_sqft_wall" } ]
```

That is the design house's wall: seven layers, with strapping added by rule because the exterior insulation is 1.5 in or more. The baseline's wall asks for six (no strapping).

**Up (step vi):** `{ request, response, entries }`: the exact request and response that crossed seam C (kept for the record), and one entry per item in the order asked. An answer of "no estimate" is reshaped to `{ noEstimate: true, derivation }`.

### Seam C: the client and the cost system

This is where Volta's API plugs in.

**Down (step iv): the request.** One per house and category, so up to twelve per costing, sent one after another. The tool costs again (with no cache) about 300 ms after any change: an answer, a Points pick or a builder's own price.

```json
{ "region": "CA-NS",
  "year": 2026,
  "construction_context": "new_construction",
  "targets": [
    { "target_id": "wall.framing.stud_2x6_16oc", "takeoff_unit": "per_sqft_wall" },
    "... one per item" ] }
```

Region, year and construction context come from `data/cost/settings.yaml`; each target's takeoff unit comes with its item from `data/cost/taxonomy-lookup.yaml`. The takeoff units in use are `per_sqft_wall`, `per_sqft_basement_wall`, `per_sqft_window`, `per_opening` and `per_dwelling_unit`.

Some targets carry a `context` with the ratings or sizes we thought might scale the price. It is our guess at what matters; use what is useful and ignore the rest.

```json
{ "target_id": "window.window_unit.triple_vinyl", "takeoff_unit": "per_sqft_window",
  "context": { "glazing": "triple", "frame_material": "vinyl", "usi": 1.22 } }
{ "target_id": "air_tightness.air_sealing.air_seal_detailing", "takeoff_unit": "per_dwelling_unit",
  "context": { "ach50_target": 1.5 } }
{ "target_id": "ventilation.hrv.unit", "takeoff_unit": "per_dwelling_unit",
  "context": { "sensible_recovery_pct": 75, "airflow_ls": 45 } }
{ "target_id": "domestic_hot_water.water_heater.propane_tankless_condensing", "takeoff_unit": "per_dwelling_unit",
  "context": { "uef": 0.92 } }
```

A fill priced by depth (loose-fill cellulose, for example) carries `context.installed_depth_in`.

**No quantities are ever sent:** no area, no house size. The tool works out every quantity itself.

**Up (step v): the response.** One estimate per target, in order.

```json
{ "estimates": [
  { "target_id": "wall.cladding.vinyl_siding",
    "takeoff_unit": "per_sqft_wall",
    "amount_overall": 4.05,
    "amount_material": 2.2275,
    "amount_labour": 1.8225,
    "amount_components": null,
    "field_availability": { "n_total": 0, "n_overall": 0, "n_material": 0, "n_labour": 0 },
    "currency": "CAD",
    "region_requested": "CA-NS", "region_used": "CA-NS",
    "year_requested": 2026, "year_used": 2026,
    "certainty": { "tier": "low", "sample_size": 0 },
    "resolution_applied": { "target_match": "exact" },
    "derivation": "Placeholder: an invented unit cost ... Not a price." },
  "... one per target" ] }
```

- `amount_overall` is a unit cost in the target's takeoff unit, for example $ per sq ft of wall.
- `amount_material` and `amount_labour` may be `null`. Where they don't add up to the overall amount, the tool splits the overall amount by the shares of the two (methodology M8).
- `resolution_applied.target_match` is one of `exact`, `adjacent_option`, `context_band` or `backstop`. An answer drawn from something close says so, and the record keeps it. For example, 2.5 in XPS answered from all XPS of 2 in and over: `{ "target_match": "context_band", "band": "2in_plus", "drawn_from": [ ... ] }`.
- A target with no data is answered `{ "target_id": ..., "no_estimate": true, "derivation": "why" }`. The tool counts it as not costed and says so; it never invents a price.
- Answers are matched to targets by position, so the estimates must come back in the order asked; a different count is an error. The tool does not check `currency`, `year_used` or `certainty` yet.

**The swap.** Today `src/costSystem/transport.js` is one line that points the client at the stand-in. When the API exists, that line points at the API instead, and nothing above seam C changes. The stand-in answers from `src/costSystemStandIn/table.json`, a table of invented unit costs; it knows nothing about houses or walls.

`src/costSystemStandIn/contractSuite.js` states what the tool assumes of whatever answers at seam C:
- one entry per target, in order
- `amount_overall` numeric on every costed entry
- `target_match` one of the four values
- an unknown target answered with `no_estimate` and a derivation
- an asynchronous answer
- no `quantity`, `area` or `sqft` key in any request

`runContractSuite(answerFn)` takes any answering function. It runs against the stand-in today and can be pointed at the real API to show exactly where it differs from what we assumed.

## 5. Built-in values

Values and rules fixed inside the tool live in readable files in `data/cost/`, and nowhere else. `npm run generate` validates them and writes the JSON the tool loads. Costing reads them by name; nothing writes to them at run time. Each file says at the top which of its values are placeholders.

| File | What it holds |
|---|---|
| `settings.yaml` | Region, year and construction context sent with every request; the rounding units |
| `taxonomy-lookup.yaml` | Each option in the tool and the target ID(s) it asks the cost system to price, with the takeoff unit and any context. The IDs are those of the measures list sent to Volta on 2026-12-11 (`data/cost/reference/ecp-measures-2026-12-11-ids.json`), and a test fails if one is missing from it. |
| `house-defaults.yaml` | The stored houses, one per house type, storeys and size band, so the builder never enters a dimension. All geometry is a placeholder until it is lined up with Volta's archetypes. |
| `baselines.yaml` | What the Code minimum and Typical Tier 2 houses contain, category by category |
| `assumed-walls.yaml` | The above-ground wall priced when a builder picks a wall by its RSI only |
| `assumed-foundations.yaml` | The below-grade wall priced for each below-grade RSI level |
| `layer-rules.yaml` | Layers a wall gets beyond the ones the builder picked (today: strapping, from 1.5 in of exterior insulation) |
| `water-heater-parts.yaml` | What each water heater needs installed beside it (circuit, venting, drain and so on), so heaters compare fairly |
| `display-words.yaml` | Words on screen only; no effect on any figure |

## 6. The record of a costed house

Every costing produces one JSON record that holds every value, formula and assumption behind its figures. Builders never see it; it is what QA checks and what any later export would be built from. `npm run --silent cost:record -- house.json` prints the record for any house.

Every value in it is labelled with its kind: `user` (the builder's choice), `sent`, `returned`, `calculated` (which names its formula and inputs) or `builtIn` (which names the file and key it came from). The requests and responses are kept exactly as they crossed seam C. The same inputs always give the same record.

Top-level sections: `inputs`, `quantities`, `houses` (each house, each category, each item), `requests`, `differences`, `settings` and `display` (every figure and word the Cost tab shows, built from the rest).

An excerpt, one layer of the worked example's design wall (invented unit costs):

```json
{ "slot": "continuousInsulation", "description": "XPS 2\"",
  "item":     { "value": { "itemId": "wall.continuous_insulation.xps_iv_2in",
                           "takeoffUnit": "per_sqft_wall" }, "kind": "sent" },
  "match":    { "value": "exact", "kind": "builtIn",
                "from": "data/cost/taxonomy-lookup.yaml#aboveGroundWalls.continuous_insulation.XPS|2\"" },
  "quantity": { "value": 2134.44, "unit": "sqft", "kind": "calculated", "formula": "M1" },
  "unitCost": { "returned": { "value": 2.9, "unit": "$/sqft", "kind": "returned" },
                "used":     { "value": 2.9, "unit": "$/sqft", "kind": "returned" }, "...": "..." },
  "...": "..." }
```

For the worked example: 2,134.44 sq ft of opaque wall; this design's wall $33,083.82, the baseline's $28,281.33; a difference of $4,802.49, shown as +$5,000.

## 7. The formulas

Written up, each worked through on an example house, in `docs/methodology/cost-layer.md`. Each formula is its own short file in `src/costing/steps/` that cites its M number and has tests with hand-worked numbers.

- **M1** Opaque wall area (rim joists included)
- **M2** Cost of an item and of a category: unit cost × quantity, summed
- **M3** Difference: this design − the baseline
- **M4** Rounding for display: the headline and the category list to $500 (figures inside an opened category to $50)
- **M5** Window and door quantities
- **M6** Below-grade wall area
- **M7** Items costed once per house (an HRV, a water heater, a blower door test)
- **M8** Material and labour, and the split when they don't add up
- **M9** Rounding so the category figures add up to the headline
- **M10** Heated volume of a stored house

The methodology also states the rules that are not formulas. The one that matters most here: unit costs are used exactly as returned and never adjusted.

## 8. Not settled yet

- **The contract.** `docs/cost-system-contract.md` describes the request and response above in more detail. It was written against D1 and Volta's September draft taxonomy and is being brought in line with the measures list. Where it and the code differ, the code and this document are current.
- **Placeholders.** The stored houses' dimensions, the baselines' contents and the rounding units are placeholders, marked as such in their files.
- **The Optimize tab** (next piece, not started) will ask for all the unit costs it needs once, then price thousands of packages with the same formulas. Its requests will look the same; there will be more targets per costing.
- **What the API looks like.** Everything at seam C is our assumption. Today costing reads the response's field names (`amount_overall`, `amount_material`, `amount_labour`, `resolution_applied`) directly and the client passes estimates through untranslated. If Volta's API works differently, the plan is for the client (`src/costSystem/`) to translate, so nothing above it moves; that translation is not written yet.
- **Not built yet:** an HTTP transport to a real API (authentication, timeouts, error responses) and a way to run the contract suite against a live API. The transport is one function, so whichever form the API takes, only that part is written.
- **The target IDs.** 133 of the IDs on the measures list are BEA's proposals where the draft taxonomy had no item; they are Volta's to accept or rename.
