# Taxonomy snapshot

`taxonomy-snapshot-2026-10-15.csv` is a byte-for-byte copy of
`/srv/clients/BTZx/cost-DB-and-ECP/25_Working/D1_Final/appendices/taxonomy_options_catalog.csv`,
in the consulting project folder.

- **Date:** 2026-10-15.
- **What it is:** Volta's draft taxonomy as attached to D1 v1.0 Appendix A; not final.
- **Contents:** 1,117 option rows, one per taxonomy ID (`target_id`), with the columns
  `record_type,component_id,layer_id,layer_option_count,slug,target_id,label,pricing_model,display`.
  Line endings are CRLF, as in the source.

`data/cost/taxonomy-lookup.yaml` is checked against this file: every `target_id` it names must be here.
`npm run generate` writes the sorted list of IDs to `src/data/generated/cost/taxonomy-ids.json`.

Do not edit the CSV. When a newer taxonomy arrives, add it as a new dated file, point
`SNAPSHOT_FILE` in `scripts/loadCost.js` at it, and re-check the lookup.
