# Cost-system contract

What the ECP Calculator will send to the cost system, what it needs back, and where each point comes from. This document is the tool's one written statement of what it assumes of the cost system's API. The API does not exist yet, so the tool today talks to a stand-in that answers exactly as this document says, from invented numbers. Nothing here is a settled agreement: every point not tagged *D1* is something we would like Volta to confirm or correct (the questions are at the end).

## How each point is tagged

- *D1:* stated in D1 v1.0, section 2.5 and Appendix A.
- *Volta draft:* stated in Volta's cost system prototype of 2026-09-28 (its connection spec, resolve policy and taxonomy v0 proposal). That draft is marked draft, predates the taxonomy snapshot of 2026-10-15, and uses some different IDs, but it says more than D1 about requests, units, widening and the "no estimate" case.
- *BEA placeholder:* neither source says; the tool assumes it and asks Volta.

## What the tool does

For one house, the tool asks for the unit cost of each layer of a wall (cladding, framing, cavity insulation and so on). It asks once per category per house, and sends every item that category needs in one request. It never sends a quantity, an area or a house size; the tool multiplies the unit costs by areas, counts and dwelling units itself. The same request shape serves all six cost categories (above-ground walls, below-grade walls, windows and doors, airtightness, ventilation, water heating). Each target carries the unit its item is priced in, from the measures list BEA sent Volta on 2026-12-11:

| `takeoff_unit` | Used for |
|---|---|
| `per_sqft_wall` | Above-ground wall layers (per square foot of opaque wall) |
| `per_sqft_basement_wall` | Below-grade wall layers (per square foot of basement wall) |
| `per_sqft_window` | Windows (per square foot of window; Volta's appendices say per opening, which we would like confirmed) |
| `per_opening` | Doors |
| `per_dwelling_unit` | Airtightness items, the HRV, water heaters and their parts |

Every ID the tool asks for is an exact ID from that list; it never asks for a nearest item.

## Request

```json
{ "region": "CA-NS", "year": 2026, "construction_context": "new_construction",
  "targets": [
    { "target_id": "wall.framing.stud_2x6_16oc", "takeoff_unit": "per_sqft_wall" },
    { "target_id": "wall.cavity_insulation.blown_cellulose_r3_6_per_in", "takeoff_unit": "per_sqft_wall",
      "context": { "installed_depth_in": 9.25 } },
    { "target_id": "ventilation.hrv.unit", "takeoff_unit": "per_dwelling_unit",
      "context": { "sensible_recovery_pct": 65, "airflow_ls": 45 } }
  ] }
```

- *Volta draft:* a batch query of many targets in one call (`POST /v1/costs/query`); `target_id`, `region`, `year` and `takeoff_unit` are required on a read; `construction_context` is accepted; the unit is one of the units above (the draft names `per_sqft_wall` only); a fill priced per inch needs `context.installed_depth_in`; an optional `resolution` policy exists, which the tool does not send (it accepts the API's default, "product" mode, which widens until a cost can be returned).
- *BEA placeholder:* the exact shape of the batch body. The draft shows the single-target form only.
- *BEA placeholder:* context travels with the item and is exactly what the measures list gives for it, nothing the tool invents. Walls, above and below grade, send only `installed_depth_in` on a fill priced per inch. Windows send `{ glazing, frame_material, usi }` and doors `{ usi }`. Airtightness sends `ach50_target` on air sealing; the blower-door test sends no context. The HRV sends `{ sensible_recovery_pct, airflow_ls }`, `airflow_ls` being the size class the tool chose from the house's bedrooms. Water heaters send `{ ef }` or `{ uef }` with `tank_size_gal` (none for a tankless heater); fuel-fired venting sends `{ configuration }`, `storage` or `tankless`. A target asked in a unit it is not priced in, or without context its price depends on, is answered "no estimate".
- *BEA placeholder:* the same target may appear more than once in one request, and each occurrence gets its own entry in the response.

## Response

One entry per target asked for, in the order asked, in the shape of the draft's `ServedCostEstimate`:

```json
{ "target_id": "wall.continuous_insulation.xps_iv_2_5in", "takeoff_unit": "per_sqft_wall",
  "amount_overall": 3.30, "amount_material": null, "amount_labour": null, "amount_components": null,
  "field_availability": { "n_total": 9, "n_overall": 9, "n_material": 0, "n_labour": 0 },
  "currency": "CAD",
  "region_requested": "CA-NS", "region_used": "CA-NS", "year_requested": 2026, "year_used": 2025,
  "certainty": { "tier": "low", "sample_size": 9 },
  "resolution_applied": { "target_match": "context_band", "band": "2in_plus",
                          "drawn_from": ["wall.continuous_insulation.xps_iv_2in",
                                         "wall.continuous_insulation.xps_iv_3in"] },
  "derivation": "Median of 9 field submissions for XPS 2 in and over (CA-NS, 2025); no data for 2.5 in" }
```

That entry is illustrative: the sample counts and the derivation are what we imagine a real answer looking like. The stand-in's answers have the same fields, but carry placeholder metadata: zero sample counts, the requested region and year echoed back as the ones used, certainty tier `low` (`backstop` for its one backstop row), and a derivation that begins "Placeholder". The example files below hold what the stand-in actually returns.

- *D1 and Volta draft:* the field names and types, other than `resolution_applied`.
- *D1 and Volta draft:* material and labour amounts need not be present, and need not add up to the overall amount. The unit cost the tool uses is always `amount_overall`. Where an answer returns both a material and a labour amount, neither negative and their sum above zero, the tool splits `amount_overall` by their shares so the split adds up to it; otherwise the item has a total only. The returned amounts are kept unchanged in the record, and a category shows a material and labour split only when every item in it, in both houses, has one.
- *D1 and Volta draft:* when a target has too little data, the answer widens in a fixed order (an adjacent option, then a band such as `under_2in` or `2in_plus`, then a backstop) and still comes back under the target asked. Two options returning the same cost is normal, not an error.
- *BEA placeholder:* the shape of `resolution_applied`. The draft lists the field and says its shape is to come. The tool needs three things from it: whether the match was exact; if not, which step was used; and what the answer was drawn from. So `target_match` is one of `exact`, `adjacent_option`, `context_band`, `backstop`; `band` names the band when there is one; `drawn_from` lists the target IDs the answer was drawn from. For an exact match it is just `{ "target_match": "exact" }`.
- *BEA placeholder:* a fill priced per inch is answered as one amount per square foot of wall, at the depth sent in `context.installed_depth_in` (see question 4).
- *Volta draft:* when nothing exists at all, a structured "no estimate" answer with a `derivation` saying what was tried.
- *BEA placeholder:* the form of that answer: `{ "target_id": "...", "no_estimate": true, "derivation": "..." }`, in place of a full entry, still one per target and in order.

## Examples

Request and response pairs in `docs/cost-system-contract/`, each `{ "request": ..., "response": ... }`:

| File | What it shows |
|---|---|
| `worked-example-design.json` | The seven layers of a single-stud wall (2x6 at 16 in, R24 batt, 2 in XPS, 7/16 in OSB, vinyl siding, strapping, 1/2 in gypsum). The 6 mil poly is not priced. |
| `worked-example-baseline.json` | The same wall with 1 in XPS and no strapping |
| `drawn-from-band.json` | XPS at 2.5 in, answered from the band `2in_plus` |
| `no-estimate.json` | One target the cost system has nothing for, next to one it has |

The tool's tests read these files, so the examples cannot drift from what the stand-in does.

## Questions for Volta

1. Which taxonomy version will the API use, and how do updates reach us? The snapshot of 2026-10-15 and the prototype of 2026-09-28 already use different IDs for the same items.
2. Which of the IDs on the measures list of 2026-12-11 are in your catalogue? 133 are BEA proposals not yet in it. The tool asks for those IDs exactly, never for a nearest item, so an item missing from the catalogue is answered "no estimate" until it is added.
3. What is the batch request body, and what is the shape of `resolution_applied`?
4. For a fill priced per inch, is the amount returned per square foot of wall at the depth sent?
5. Are the units above the ones the API will use for each item, in particular windows per square foot (`per_sqft_window`) and doors per opening (`per_opening`), and do the context keys match your catalogue?
6. What is the form of "no estimate", of errors, and of access (keys, limits)?
