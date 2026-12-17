# Reference files

## Measures list IDs (what the lookup is checked against)

`ecp-measures-2026-12-11-ids.json` is `{ target_id: takeoff_unit }` for every item (212) in
`mappings/ecp/ecp-measures-2026-12-11/ecp-tool-measures-2026-12-11.json` of Volta's
`btzx-cost-system-proto` repository (local clone at `/opt/ecp/btzx-cost-system-proto`, commit `f1f724c`), nothing
else.

- **Date:** 2026-12-11.
- **What it is:** the list of items BEA sent Volta on 2026-12-11, in answer to Aidan's request for "a final list of
  the measures you'll need to query". Every option the tool offers has its own item on it; 133 of the IDs are BEA
  proposals not yet in Volta's catalogue.

`data/cost/taxonomy-lookup.yaml` and `data/cost/water-heater-parts.yaml` are checked against this file: every
`target_id` they name must be here, with the same `takeoff_unit`. `npm run generate` writes the sorted list of IDs
to `src/data/generated/cost/taxonomy-ids.json`.

Do not edit it. When a newer list or Volta's curated catalogue arrives, add it as a new dated file, point
`REFERENCE_FILE` in `scripts/loadCost.js` at it, and re-check the lookup.

## Taxonomy snapshot (superseded)

`taxonomy-snapshot-2026-10-15.csv` is a byte-for-byte copy of
`/srv/clients/BTZx/cost-DB-and-ECP/25_Working/D1_Final/appendices/taxonomy_options_catalog.csv`,
in the consulting project folder: Volta's draft taxonomy as attached to D1 v1.0 Appendix A (1,117 option rows,
CRLF line endings). Piece 1's lookup was checked against it. Kept as a dated record; nothing reads it now.
