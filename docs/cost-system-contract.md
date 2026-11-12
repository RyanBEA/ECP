# Cost-system contract

What the ECP Calculator will send to the cost system, what it needs back, and where each point comes from. This document is the tool's one written statement of what it assumes of the cost system's API. The API does not exist yet, so the tool today talks to a stand-in that answers exactly as this document says, from invented numbers. Nothing here is a settled agreement: every point not tagged *D1* is something we would like Volta to confirm or correct (the questions are at the end).

## How each point is tagged

- *D1:* stated in D1 v1.0, section 2.5 and Appendix A.
- *Volta draft:* stated in Volta's cost system prototype of 2026-09-28 (its connection spec, resolve policy and taxonomy v0 proposal). That draft is marked draft, predates the taxonomy snapshot of 2026-10-15, and uses some different IDs, but it says more than D1 about requests, units, widening and the "no estimate" case.
- *BEA placeholder:* neither source says; the tool assumes it and asks Volta.

## What the tool does

For one house, the tool asks for the unit cost of each layer of a wall (cladding, framing, cavity insulation and so on). It asks once per category per house, and sends every item that category needs in one request. It never sends a quantity, an area or a house size; the tool multiplies the unit costs by areas itself. All costs are per square foot of opaque wall (`per_sqft_wall`).

## Request

```json
{ "region": "CA-NS", "year": 2026, "construction_context": "new_construction",
  "targets": [
    { "target_id": "wall.framing.stud_2x6_16oc", "takeoff_unit": "per_sqft_wall" },
    { "target_id": "wall.cavity_insulation.blown_cellulose_r3_6_per_in", "takeoff_unit": "per_sqft_wall",
      "context": { "installed_depth_in": 9.25 } }
  ] }
```

- *Volta draft:* a batch query of many targets in one call (`POST /v1/costs/query`); `target_id`, `region`, `year` and `takeoff_unit` are required on a read; `construction_context` is accepted; the unit is `per_sqft_wall`; a fill priced per inch needs `context.installed_depth_in`; an optional `resolution` policy exists, which the tool does not send (it accepts the API's default, "product" mode, which widens until a cost can be returned).
- *BEA placeholder:* the exact shape of the batch body. The draft shows the single-target form only.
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
- *D1 and Volta draft:* material and labour amounts need not be present, and need not add up to the overall amount. The tool uses `amount_overall` only and never adds the others.
- *D1 and Volta draft:* when a target has too little data, the answer widens in a fixed order (an adjacent option, then a band such as `under_2in` or `2in_plus`, then a backstop) and still comes back under the target asked. Two options returning the same cost is normal, not an error.
- *BEA placeholder:* the shape of `resolution_applied`. The draft lists the field and says its shape is to come. The tool needs three things from it: whether the match was exact; if not, which step was used; and what the answer was drawn from. So `target_match` is one of `exact`, `adjacent_option`, `context_band`, `backstop`; `band` names the band when there is one; `drawn_from` lists the target IDs the answer was drawn from. For an exact match it is just `{ "target_match": "exact" }`.
- *BEA placeholder:* a fill priced per inch is answered as one amount per square foot of wall, at the depth sent in `context.installed_depth_in` (see question 4).
- *Volta draft:* when nothing exists at all, a structured "no estimate" answer with a `derivation` saying what was tried.
- *BEA placeholder:* the form of that answer: `{ "target_id": "...", "no_estimate": true, "derivation": "..." }`, in place of a full entry, still one per target and in order.

## Examples

Request and response pairs in `docs/cost-system-contract/`, each `{ "request": ..., "response": ... }`:

| File | What it shows |
|---|---|
| `worked-example-design.json` | The eight layers of a single-stud wall (2x6 at 16 in, R24 batt, 2 in XPS, 7/16 in OSB, vinyl siding, 6 mil poly, strapping, 1/2 in gypsum) |
| `worked-example-baseline.json` | The same wall with 1 in XPS and no strapping |
| `drawn-from-band.json` | XPS at 2.5 in, answered from the band `2in_plus` |
| `no-estimate.json` | One target the cost system has nothing for, next to one it has |

The tool's tests read these files, so the examples cannot drift from what the stand-in does.

## Questions for Volta

1. Which taxonomy version will the API use, and how do updates reach us? The snapshot of 2026-10-15 and the prototype of 2026-09-28 already use different IDs for the same items.
2. The wall builder offers some items the snapshot does not have; for those the tool asks for the nearest item the snapshot does have. We would like them added. The list as it stands today is in the appendix; it is produced by `npm run --silent cost:nearest` in the ECP Calculator repository and will change as the tool does.
3. What is the batch request body, and what is the shape of `resolution_applied`?
4. For a fill priced per inch, is the amount returned per square foot of wall at the depth sent?
5. Is every wall layer answered in `per_sqft_wall`, including framing and insulated concrete forms (ICF)?
6. What is the form of "no estimate", of errors, and of access (keys, limits)?

## Appendix: items the snapshot does not have

Each row is a wall-builder option for which the tool asks for the nearest item in the taxonomy snapshot of 2026-10-15 (the last column says why that item was chosen). The first two columns identify the wall-builder option: the kind of layer, then the option as the tool names it (wall type, stud size and spacing; material and thickness; and so on).

| Kind of layer | Option | Item asked for | Why it stands in |
|---|---|---|---|
| Framing | wood\|2x4\|16 | `wall.framing.stud_2x4_24oc` | 2x4 studs at 16 in. The snapshot has 2x4 studs only at 24 in; the same stud at a wider spacing is closer in cost than a 2x6 at 16 in, but it leaves out a third of the studs. |
| Framing | wood\|2x4\|19 | `wall.framing.stud_2x4_24oc` | 2x4 studs at 19 in. The snapshot has 2x4 studs only at 24 in, the nearest spacing it offers for this stud; it leaves out a few studs. |
| Framing | wood\|2x6\|19 | `wall.framing.stud_2x6_16oc` | 2x6 studs at 19 in. The snapshot has 2x6 studs at 16 and 24 in; 16 in is the nearer spacing, and it counts a few studs too many rather than too few. |
| Framing | wood\|2x8\|16 | `wall.framing.stud_2x6_16oc` | 2x8 studs at 16 in. The snapshot has no wood stud deeper than 2x6; the 2x6 at the same spacing is the closest, and understates the deeper lumber. |
| Framing | wood\|2x8\|19 | `wall.framing.stud_2x6_16oc` | 2x8 studs at 19 in. The snapshot has no wood stud deeper than 2x6 and no 19 in spacing; the 2x6 at 16 in, the nearer spacing, is the closest, and understates the deeper lumber. |
| Framing | wood\|2x8\|24 | `wall.framing.stud_2x6_24oc` | 2x8 studs at 24 in. The snapshot has no wood stud deeper than 2x6; the 2x6 at the same spacing is the closest, and understates the deeper lumber. |
| Framing | wood\|2x10\|16 | `wall.framing.stud_2x6_16oc` | 2x10 studs at 16 in. The snapshot has no wood stud deeper than 2x6; the 2x6 at the same spacing is the closest, and understates the deeper lumber. |
| Framing | wood\|2x10\|19 | `wall.framing.stud_2x6_16oc` | 2x10 studs at 19 in. The snapshot has no wood stud deeper than 2x6 and no 19 in spacing; the 2x6 at 16 in, the nearer spacing, is the closest, and understates the deeper lumber. |
| Framing | wood\|2x10\|24 | `wall.framing.stud_2x6_24oc` | 2x10 studs at 24 in. The snapshot has no wood stud deeper than 2x6; the 2x6 at the same spacing is the closest, and understates the deeper lumber. |
| Framing | wood\|2x12\|16 | `wall.framing.stud_2x6_16oc` | 2x12 studs at 16 in. The snapshot has no wood stud deeper than 2x6; the 2x6 at the same spacing is the closest, and understates the deeper lumber. |
| Framing | wood\|2x12\|19 | `wall.framing.stud_2x6_16oc` | 2x12 studs at 19 in. The snapshot has no wood stud deeper than 2x6 and no 19 in spacing; the 2x6 at 16 in, the nearer spacing, is the closest, and understates the deeper lumber. |
| Framing | wood\|2x12\|24 | `wall.framing.stud_2x6_24oc` | 2x12 studs at 24 in. The snapshot has no wood stud deeper than 2x6; the 2x6 at the same spacing is the closest, and understates the deeper lumber. |
| Framing | steel\|2x3-5/8\|16 | `wall.framing.steel_2x4in` | 3-5/8 in steel studs at 16 in. The snapshot's steel framing has no spacing, and steel 2x4 is the size this stud stands for (the wall builder lists its batts as 2x4), so all three spacings ask for this one item. |
| Framing | steel\|2x3-5/8\|19 | `wall.framing.steel_2x4in` | 3-5/8 in steel studs at 19 in. The snapshot's steel framing has no spacing, and steel 2x4 is the size this stud stands for (the wall builder lists its batts as 2x4), so all three spacings ask for this one item. |
| Framing | steel\|2x3-5/8\|24 | `wall.framing.steel_2x4in` | 3-5/8 in steel studs at 24 in. The snapshot's steel framing has no spacing, and steel 2x4 is the size this stud stands for (the wall builder lists its batts as 2x4), so all three spacings ask for this one item. |
| Framing | steel\|2x6\|16 | `wall.framing.steel_2x6in` | Steel 2x6 studs at 16 in. The snapshot's steel 2x6 framing has no spacing, so all three spacings ask for this one item and cost the same. |
| Framing | steel\|2x6\|19 | `wall.framing.steel_2x6in` | Steel 2x6 studs at 19 in. The snapshot's steel 2x6 framing has no spacing, so all three spacings ask for this one item and cost the same. |
| Framing | steel\|2x6\|24 | `wall.framing.steel_2x6in` | Steel 2x6 studs at 24 in. The snapshot's steel 2x6 framing has no spacing, so all three spacings ask for this one item and cost the same. |
| Service wall framing | 2x4\|16 | `wall.framing.stud_2x4_24oc_service` | Service-wall 2x4 studs at 16 in. The snapshot's only service-wall framing is 2x4 at 24 in; same stud and purpose, but it leaves out a third of the studs. |
| Service wall framing | 2x4\|19 | `wall.framing.stud_2x4_24oc_service` | Service-wall 2x4 studs at 19 in. The snapshot's only service-wall framing is 2x4 at 24 in; same stud and purpose at the nearest spacing it has, leaving out a few studs. |
| Service wall framing | 2x6\|16 | `wall.framing.stud_2x6_16oc` | Service-wall 2x6 studs at 16 in. The snapshot has no 2x6 service-wall framing; the 2x6 wall framing at 16 in is the same lumber and spacing, though priced as a bearing wall. |
| Service wall framing | 2x6\|19 | `wall.framing.stud_2x6_16oc` | Service-wall 2x6 studs at 19 in. The snapshot has no 2x6 service-wall framing; the 2x6 wall framing at 16 in, the nearer spacing, is the closest, though priced as a bearing wall. |
| Service wall framing | 2x6\|24 | `wall.framing.stud_2x6_24oc` | Service-wall 2x6 studs at 24 in. The snapshot has no 2x6 service-wall framing; the 2x6 wall framing at 24 in is the same lumber and spacing, though priced as a bearing wall. |
| Service wall framing | 2x8\|16 | `wall.framing.stud_2x6_16oc` | Service-wall 2x8 studs at 16 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 16 in is the closest. |
| Service wall framing | 2x8\|19 | `wall.framing.stud_2x6_16oc` | Service-wall 2x8 studs at 19 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 16 in, the nearer spacing, is the closest. |
| Service wall framing | 2x8\|24 | `wall.framing.stud_2x6_24oc` | Service-wall 2x8 studs at 24 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 24 in is the closest. |
| Service wall framing | 2x10\|16 | `wall.framing.stud_2x6_16oc` | Service-wall 2x10 studs at 16 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 16 in is the closest. |
| Service wall framing | 2x10\|19 | `wall.framing.stud_2x6_16oc` | Service-wall 2x10 studs at 19 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 16 in, the nearer spacing, is the closest. |
| Service wall framing | 2x10\|24 | `wall.framing.stud_2x6_24oc` | Service-wall 2x10 studs at 24 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 24 in is the closest. |
| Service wall framing | 2x12\|16 | `wall.framing.stud_2x6_16oc` | Service-wall 2x12 studs at 16 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 16 in is the closest. |
| Service wall framing | 2x12\|19 | `wall.framing.stud_2x6_16oc` | Service-wall 2x12 studs at 19 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 16 in, the nearer spacing, is the closest. |
| Service wall framing | 2x12\|24 | `wall.framing.stud_2x6_24oc` | Service-wall 2x12 studs at 24 in. The snapshot has no service-wall framing deeper than 2x4 and no wood stud deeper than 2x6; the 2x6 wall framing at 24 in is the closest. |
| Cavity insulation | wood\|Mineral Wool Batt\|2x4 R14 | `wall.cavity_insulation.r14_batt_2x4` | Mineral wool batt, R14 in a 2x4 cavity. The snapshot's batts name no material and are read as fibreglass; this is the same R-value and cavity, but mineral wool usually costs more. |
| Cavity insulation | wood\|Mineral Wool Batt\|2x6 R22 | `wall.cavity_insulation.r22_batt_2x6` | Mineral wool batt, R22 in a 2x6 cavity. The snapshot's batts name no material and are read as fibreglass; this is the same R-value and cavity, but mineral wool usually costs more. |
| Cavity insulation | wood\|Mineral Wool Batt\|2x6 R24 | `wall.cavity_insulation.r24_batt_2x6` | Mineral wool batt, R24 in a 2x6 cavity. The snapshot's batts name no material and are read as fibreglass; this is the same R-value and cavity, but mineral wool usually costs more. |
| Cavity insulation | wood\|Mineral Wool Batt\|2x8 R28 | `wall.cavity_insulation.r28_batt_2x8` | Mineral wool batt, R28 in a 2x8 cavity. The snapshot's batts name no material and are read as fibreglass; this is the same R-value and cavity, but mineral wool usually costs more. |
| Cavity insulation | wood\|Dense Pack Cellulose\|2x4 | `wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in` | Dense-pack cellulose blown into a 2x4 cavity. The snapshot's only dense-pack per-inch ID is filed under continuous insulation as a double-stud gap fill; the material and installation are the same in a stud cavity. |
| Cavity insulation | wood\|Dense Pack Cellulose\|2x6 | `wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in` | Dense-pack cellulose blown into a 2x6 cavity. The snapshot's only dense-pack per-inch ID is filed under continuous insulation as a double-stud gap fill; the material and installation are the same in a stud cavity. |
| Cavity insulation | wood\|Dense Pack Cellulose\|2x8 | `wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in` | Dense-pack cellulose blown into a 2x8 cavity. The snapshot's only dense-pack per-inch ID is filed under continuous insulation as a double-stud gap fill; the material and installation are the same in a stud cavity. |
| Cavity insulation | wood\|Dense Pack Cellulose\|2x10 | `wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in` | Dense-pack cellulose blown into a 2x10 cavity. The snapshot's only dense-pack per-inch ID is filed under continuous insulation as a double-stud gap fill; the material and installation are the same in a stud cavity. |
| Cavity insulation | wood\|Dense Pack Cellulose\|2x12 | `wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in` | Dense-pack cellulose blown into a 2x12 cavity. The snapshot's only dense-pack per-inch ID is filed under continuous insulation as a double-stud gap fill; the material and installation are the same in a stud cavity. |
| Cavity insulation | wood\|Loose Fill Fiberglass\|2x4 | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) blown into a 2x4 cavity. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Cavity insulation | wood\|Loose Fill Fiberglass\|2x6 | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) blown into a 2x6 cavity. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Cavity insulation | wood\|Loose Fill Fiberglass\|2x8 | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) blown into a 2x8 cavity. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Cavity insulation | wood\|Loose Fill Fiberglass\|2x10 | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) blown into a 2x10 cavity. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Cavity insulation | wood\|Loose Fill Fiberglass\|2x12 | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) blown into a 2x12 cavity. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Cavity insulation | steel\|Mineral Wool Batt\|2x4 R14 | `wall.cavity_insulation.r14_batt_2x4` | Mineral wool batt, R14 in a 3-5/8 in steel-stud cavity. The snapshot's batts name no material and are read as fibreglass; this is the same R-value and cavity, but mineral wool usually costs more. |
| Cavity insulation | steel\|Mineral Wool Batt\|2x6 R22 | `wall.cavity_insulation.r22_batt_2x6` | Mineral wool batt, R22 in a steel 2x6 cavity. The snapshot's batts name no material and are read as fibreglass; this is the same R-value and cavity, but mineral wool usually costs more. |
| Cavity insulation | steel\|Mineral Wool Batt\|2x6 R24 | `wall.cavity_insulation.r24_batt_2x6` | Mineral wool batt, R24 in a steel 2x6 cavity. The snapshot's batts name no material and are read as fibreglass; this is the same R-value and cavity, but mineral wool usually costs more. |
| Cavity insulation | steel\|Dense Pack Cellulose\|2x3-5/8 | `wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in` | Dense-pack cellulose blown into a 3-5/8 in steel-stud cavity. The snapshot's only dense-pack per-inch ID is filed under continuous insulation as a double-stud gap fill; the material and installation are the same in a stud cavity. |
| Cavity insulation | steel\|Dense Pack Cellulose\|2x6 | `wall.continuous_insulation.dense_pack_cellulose_r3_7_per_in` | Dense-pack cellulose blown into a steel 2x6 cavity. The snapshot's only dense-pack per-inch ID is filed under continuous insulation as a double-stud gap fill; the material and installation are the same in a stud cavity. |
| Cavity insulation | steel\|Loose Fill Fiberglass\|2x3-5/8 | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) blown into a 3-5/8 in steel-stud cavity. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Cavity insulation | steel\|Loose Fill Fiberglass\|2x6 | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) blown into a steel 2x6 cavity. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Double-stud fill | Loose Fill Fiberglass | `wall.cavity_insulation.mineral_fibre_r2_7_per_in` | Loose-fill fibreglass (R-4.2/in in the wall builder) filling a double-stud wall. The snapshot has no blown fibreglass; blown mineral fibre at R-2.7/in is the closest per-inch fill of the same family. |
| Continuous insulation | EPS\|2-1/2" | `wall.continuous_insulation.eps_i_3in` | EPS (Type I) board, 2-1/2 in. The snapshot has EPS Type I at 2 and 3 in but not 2-1/2 in; the 3 in board, the next thickness up, is used so the thicker option's cost is not understated. |
| Continuous insulation | Polyiso\|2-1/2" | `wall.continuous_insulation.isocyanurate_2in` | Polyiso board, 2-1/2 in. The snapshot's polyisocyanurate boards stop at 2 in; the 2 in board is the closest of the same material, and understates the thicker board. |
| Continuous insulation | Polyiso\|3" | `wall.continuous_insulation.isocyanurate_2in` | Polyiso board, 3 in. The snapshot's polyisocyanurate boards stop at 2 in; the 2 in board is the closest of the same material, and understates the thicker board. |
| Continuous insulation | Mineral Wool (Rock Wool)\|1" | `wall.continuous_insulation.semi_rigid_fiberglass_1in` | Rock wool board, 1 in. The snapshot's only rock wool board is 3 in; semi-rigid fibreglass board at the same 1 in thickness is the closest mineral wool board. |
| Continuous insulation | Mineral Wool (Rock Wool)\|1-1/2" | `wall.continuous_insulation.semi_rigid_fiberglass_2in` | Rock wool board, 1-1/2 in. The snapshot has no rock wool board under 3 in; semi-rigid fibreglass board at 2 in, the next thickness up, is the closest mineral wool board. |
| Continuous insulation | Mineral Wool (Rock Wool)\|2" | `wall.continuous_insulation.semi_rigid_fiberglass_2in` | Rock wool board, 2 in. The snapshot has no rock wool board under 3 in; semi-rigid fibreglass board at the same 2 in thickness is the closest mineral wool board. |
| Continuous insulation | Mineral Wool (Rock Wool)\|2-1/2" | `wall.continuous_insulation.mineral_wool_board_3in_r12` | Rock wool board, 2-1/2 in. The snapshot has mineral wool board at 3 in (R-12) but not 2-1/2 in; the 3 in board, the next thickness up, is used. |
| Continuous insulation | Mineral Wool (Glass Fibre)\|1-1/2" | `wall.continuous_insulation.semi_rigid_fiberglass_2in` | Glass fibre mineral wool board, 1-1/2 in. The snapshot has semi-rigid fibreglass board at 1 and 2 in; the 2 in board, the next thickness up, is used. |
| Continuous insulation | Mineral Wool (Glass Fibre)\|2-1/2" | `wall.continuous_insulation.mineral_wool_board_3in_r12` | Glass fibre mineral wool board, 2-1/2 in. The snapshot's semi-rigid fibreglass boards stop at 2 in; the 3 in mineral wool board, the next thickness up in the same family, is used. |
| Continuous insulation | Mineral Wool (Glass Fibre)\|3" | `wall.continuous_insulation.mineral_wool_board_3in_r12` | Glass fibre mineral wool board, 3 in. The snapshot's semi-rigid fibreglass boards stop at 2 in; the 3 in mineral wool board (R-12, a rock wool rating) is the same thickness of mineral wool board. |
| Continuous insulation | PIC\|2-1/2" | `wall.continuous_insulation.isocyanurate_2in` | Polyiso board, 2-1/2 in. The snapshot's polyisocyanurate boards stop at 2 in; the 2 in board is the closest of the same material, and understates the thicker board. |
| Continuous insulation | PIC\|3" | `wall.continuous_insulation.isocyanurate_2in` | Polyiso board, 3 in. The snapshot's polyisocyanurate boards stop at 2 in; the 2 in board is the closest of the same material, and understates the thicker board. |
| Cladding | wood_bevel_200 | `wall.cladding.wood_bevel` | Wood bevel siding, 200 mm boards. The snapshot has one wood bevel siding item with no board size, so the 200 and 250 mm options ask for the same item. |
| Cladding | wood_bevel_250 | `wall.cladding.wood_bevel` | Wood bevel siding, 250 mm boards. The snapshot has one wood bevel siding item with no board size, so the 200 and 250 mm options ask for the same item. |
| Service wall interior layer | EPS\|2-1/2" | `wall.continuous_insulation.eps_i_3in` | EPS (Type I) board, 2-1/2 in. The snapshot has EPS Type I at 2 and 3 in but not 2-1/2 in; the 3 in board, the next thickness up, is used so the thicker option's cost is not understated. |
| Service wall interior layer | Polyiso\|2-1/2" | `wall.continuous_insulation.isocyanurate_2in` | Polyiso board, 2-1/2 in. The snapshot's polyisocyanurate boards stop at 2 in; the 2 in board is the closest of the same material, and understates the thicker board. |
| Service wall interior layer | Polyiso\|3" | `wall.continuous_insulation.isocyanurate_2in` | Polyiso board, 3 in. The snapshot's polyisocyanurate boards stop at 2 in; the 2 in board is the closest of the same material, and understates the thicker board. |
| Service wall interior layer | Mineral Wool (Rock Wool)\|1" | `wall.continuous_insulation.semi_rigid_fiberglass_1in` | Rock wool board, 1 in. The snapshot's only rock wool board is 3 in; semi-rigid fibreglass board at the same 1 in thickness is the closest mineral wool board. |
| Service wall interior layer | Mineral Wool (Rock Wool)\|1-1/2" | `wall.continuous_insulation.semi_rigid_fiberglass_2in` | Rock wool board, 1-1/2 in. The snapshot has no rock wool board under 3 in; semi-rigid fibreglass board at 2 in, the next thickness up, is the closest mineral wool board. |
| Service wall interior layer | Mineral Wool (Rock Wool)\|2" | `wall.continuous_insulation.semi_rigid_fiberglass_2in` | Rock wool board, 2 in. The snapshot has no rock wool board under 3 in; semi-rigid fibreglass board at the same 2 in thickness is the closest mineral wool board. |
| Service wall interior layer | Mineral Wool (Rock Wool)\|2-1/2" | `wall.continuous_insulation.mineral_wool_board_3in_r12` | Rock wool board, 2-1/2 in. The snapshot has mineral wool board at 3 in (R-12) but not 2-1/2 in; the 3 in board, the next thickness up, is used. |
| Service wall interior layer | Mineral Wool (Glass Fibre)\|1-1/2" | `wall.continuous_insulation.semi_rigid_fiberglass_2in` | Glass fibre mineral wool board, 1-1/2 in. The snapshot has semi-rigid fibreglass board at 1 and 2 in; the 2 in board, the next thickness up, is used. |
| Service wall interior layer | Mineral Wool (Glass Fibre)\|2-1/2" | `wall.continuous_insulation.mineral_wool_board_3in_r12` | Glass fibre mineral wool board, 2-1/2 in. The snapshot's semi-rigid fibreglass boards stop at 2 in; the 3 in mineral wool board, the next thickness up in the same family, is used. |
| Service wall interior layer | Mineral Wool (Glass Fibre)\|3" | `wall.continuous_insulation.mineral_wool_board_3in_r12` | Glass fibre mineral wool board, 3 in. The snapshot's semi-rigid fibreglass boards stop at 2 in; the 3 in mineral wool board (R-12, a rock wool rating) is the same thickness of mineral wool board. |
| ICF form | 2-1/2" | `wall.framing.concrete_6_25in_2layer_eps_ii` | ICF wall, 2-1/2 in of EPS each side of a 6 in concrete core. The snapshot's nearest wall item is a 6-1/4 in concrete core between two layers of EPS Type II with no form thickness, so all four form thicknesses ask for it. |
| ICF form | 2-3/4" | `wall.framing.concrete_6_25in_2layer_eps_ii` | ICF wall, 2-3/4 in of EPS each side of a 6 in concrete core. The snapshot's nearest wall item is a 6-1/4 in concrete core between two layers of EPS Type II with no form thickness, so all four form thicknesses ask for it. |
| ICF form | 3-1/8" | `wall.framing.concrete_6_25in_2layer_eps_ii` | ICF wall, 3-1/8 in of EPS each side of a 6 in concrete core. The snapshot's nearest wall item is a 6-1/4 in concrete core between two layers of EPS Type II with no form thickness, so all four form thicknesses ask for it. |
| ICF form | 4-1/4" | `wall.framing.concrete_6_25in_2layer_eps_ii` | ICF wall, 4-1/4 in of EPS each side of a 6 in concrete core. The snapshot's nearest wall item is a 6-1/4 in concrete core between two layers of EPS Type II with no form thickness, so all four form thicknesses ask for it. |
