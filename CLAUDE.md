# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ECP Calculator is a React web app for calculating Energy Conservation Points (ECP) under NBC 2020. Builders and building officials use it to determine if a residential design meets Tier 2 (10 pts) or Tier 3 (20 pts) prescriptive energy performance thresholds for Climate Zone 6 (Nova Scotia).

This checkout exists to build the **cost layer**: three capabilities added to the calculator (1 prescriptive cost calculation, 2 prescriptive cost optimization, 3 performance doorway). "Tier" means an NBC tier and nothing else; the three things the tool does are "capabilities", never "phases".

## Cost layer development

The framing memo is the starting point for any cost-layer work: `docs/superpowers/framing/2026-11-10-production-build-of-cost-layer.md`. Everything under `docs/superpowers/` (framing, designs, plans) is git-ignored, so it exists only in this checkout and never reaches the public repo. The rules below come from the memo (Ryan, 2026-11-10).

### Where things stand

- **Ledger:** whiteboard session `ecp-cost-layer-progress` (https://bae.tailf67313.ts.net:9443/#ecp-cost-layer-progress/Progress). It holds one page, "Progress", and nothing else. Update it only when the overall plan moves (a piece changes status, or a partner makes a call); never add tabs to it.
- **Orientation:** whiteboard session `ecp-calculator-orientation` (https://bae.tailf67313.ts.net:9443/#ecp-calculator-orientation/Start%20here). The front door for someone new to the codebase: a snapshot of 2026-12-08 that links to the boards below. Its working files are in `docs/superpowers/tmp/orientation-board/`.
- **Whiteboard bin:** `ecp`. Every whiteboard session for this repo goes there. Design working pages are in session `ecp-cost-layer-production-build`.
- **Work items:** `bd list`. One epic per piece, `ecp-1-foundations` to `ecp-6-performance-doorway`, worked in that order. The store is local to this checkout (`.beads/` is excluded from git because the repo is public).
- **Handoffs:** `docs/superpowers/handoffs/`, newest first. Read the latest before starting.

### Branches and environments

| Branch | Where it runs | Rule |
|---|---|---|
| `dev` | this machine, and `origin/dev` on GitHub (backup and sharing; deploys nothing) | All cost-layer work happens here. Pushed to `origin/dev` (Ryan, 2026-12-18). |
| `staging` | Railway test site, https://ecp-staging.up.railway.app | Pushed when there is something to test in a browser. First pushed 2026-12-18 (v1.2.4, Cost tab restyled). |
| `main` | Railway production, ecp.baselineenergy.ca | Auto-deploys on push. Gets no cost-layer code until the cost system's API exists. |

A builder who ignores costing must see the tool exactly as it is on `main` today.

### The prototype is a reference, not a base

Working prototypes of all three capabilities exist on `origin/cost-ui-2` (Capabilities 1 and 2, the below-grade wall builder) and on the local-only branch `cost-ui-2-cap3` in the older checkout at `/srv/clients/BTZx/job-aids/20_Endorsed/D06_Job_Aid_v0.5_Alpha/ECPTool/ecp-calculator`. They were written quickly and are not understood well enough to ship.

- Read them for what the tool should do and why: `git show origin/cost-ui-2:docs/cost-layer.md` and `git show origin/cost-ui-2:docs/optimize-tab.md` are the as-built notes.
- Do not merge, cherry-pick or copy code from them. Production code is written fresh on `dev`.
- Their tests state design intent. Re-derive tests from them where they agree with current direction; do not carry the files over.
- Their comments cite ruling numbers (`R23`, `I2-3`) and spec sections that are not in this repo. Do not reproduce those citations; a reason belongs in an ADR or in the code itself.

### What "production-ready" means here

The calculations are correct and reliable: there is a written methodology for every figure the tool shows, a partner (Ryan or Mark) has checked it, and tests show the code follows it. Either partner can make any decision or sign-off in this build (Ryan, 2026-12-08); do not record open items as waiting on one of them in particular. The user interface matters, but the engineering is what the tool's reputation rests on. Above-ground effective RSI on `main` has had that scrutiny; nothing in the prototypes has.

### How the code is organized

- **Deep modules, strictly.** Each module has a small interface that hides its behaviour. Ryan and Mark must be able to follow every module's interface and what crosses each seam between modules, without reading front-end internals.
- **The cost-system seam.** Prices will come from an external cost system over an API. The path from that call to what the builder sees must be easy to follow end to end.
- **Tests first.** Write the failing test from the methodology, then the code.
- **Vocabulary** goes in `CONTEXT.md` at the repo root and **decisions** go in `docs/adr/`, one file per decision. Read `CONTEXT.md` before reading code, and `docs/adr/README.md` before writing an ADR. Add a term or an ADR when a design introduces one. ADRs cover code in this repo only. Project-wide decisions are recorded in the consulting project folder and are cited from ADRs, not copied.

### Public repository

This repo is public on GitHub. Licensed or confidential price data, and anything about contracts or commercial terms, must never be committed.

## Development Commands

```bash
npm install                         # Install dependencies (once)
npm run dev                         # Dev server at localhost:5173
npm run build                       # Production build to dist/
npm run start                       # Serve dist/ plus the print telemetry API (what Railway runs)
npm test                            # Run all tests once (Vitest)
npm run test:watch                  # Watch mode
npx vitest run src/data/ecpData.test.js      # One test file
npx vitest run -t "name of the test"         # Tests matching a name
npm run generate                    # Rebuild JSON from YAML materials
npm run generate:audit              # Generate + produce the audit Excel workbook
npm run generate:validate           # Same as `npm run generate` today: generate.js has no --validate flag
npm run --silent cost:record -- house.json   # Print the record of a costed house (inputs, formulas, costs)
npm run --silent cost:nearest       # List any lookup row that is not an exact match (prints nothing today)
```

There is no lint script.

On this server the dev server must bind to the tailnet address, never `0.0.0.0` or `localhost`. Pick a free port with `ss -tln` first:

```bash
npx vite --host 100.88.218.122 --port 5210 --strictPort    # then open http://bae:5210/
```

`vite.config.js` already allows the `bae` host.

## Architecture

- **All state in App.jsx** — no context providers, no state libraries
- **YAML-driven data pipeline** — material properties in YAML, build script generates JSON, React app imports JSON
- **Shared formulas** — `scripts/compute.js` holds the thermal RSI formulas and is used by both the build pipeline and the React app (through the `@scripts` alias in `vite.config.js`)
- **CSS variables for theming** — dark mode inverts gray scale via custom properties
- **Progressive disclosure** — wall builder shows only relevant fields per wall type
- **Dual wall input modes** — direct RSI selection or assembly-based calculation
- **Client-side Excel export** — ExcelJS dynamically imported, no server component
- **Print telemetry** — `server/` (Express + Postgres) records an anonymous event on every "Save / Print" click. It records the tier, point totals, and category/wall selections (indices and enum-like fields) only. It does **not** record the Project / Address, Permit Number, or Applicant fields, IP addresses, or any other free-text/identifying input. See [docs/infrastructure.md](docs/infrastructure.md#print-telemetry).

## Data Flow

```
data/materials/*.yaml → scripts/generate.js → src/data/generated/*.json → ecpData.js → React components
```

After editing any YAML file, run `npm run generate` to regenerate JSON, then `npm test` to validate. This covers `data/cost/*.yaml` too.

## Key Files

| File | Role |
|------|------|
| `src/App.jsx` | Root component — owns all application state |
| `src/App.css` | All styles — CSS custom properties, dark/light theming |
| `src/data/ecpData.js` | API layer — imports generated JSON + compute module |
| `src/components/WallBuilder.jsx` | Wall assembly builder (simple + builder modes) |
| `src/components/WallSection.jsx` | SVG wall cross-section diagram |
| `src/components/CategoryCard.jsx` | Standard category selection card |
| `src/components/PrintSummary.jsx` | Print-only ECP summary table (Save/Print feature) |
| `src/utils/printEvent.js` | Builds + sends anonymous print telemetry events |
| `server/index.js` | Express server: static `dist/` + print telemetry API |
| `server/db.js` | Postgres access for print telemetry (init, insert, export, health) |
| `server/validate.js` | Pure validation for incoming print telemetry events |
| `scripts/generate.js` | Data pipeline: YAML → JSON lookups + audit workbook |
| `scripts/compute.js` | Thermal RSI formulas (shared between pipeline and React app) |
| `data/materials/*.yaml` | Source of truth for all material properties |
| `src/data/generated/*.json` | Pre-computed lookups (committed, regenerated by pipeline) |

Cost layer (pieces 1 and 2; `dev` only):

| File | Role |
|------|------|
| `src/costing/index.js` | `costHouse({ houseDetails, designPicks, baselineId, ownPrices })`, and the words functions `baselineContents`, `houseSummary`, `houseDescription`, `baselineName`: the only functions a screen calls (ADR 0009) |
| `src/costing/engine.js` | `costResolvedHouse`: asks one request per category per house, then builds the record in one place (inner entry, tests only) |
| `src/costing/words.js` | `baselineContents(baselineId, partialHouse)`, `houseSummary(houseDetails, { heatPump, baselineId })`, `houseDescription(houseDetails)`, `baselineName(baselineId)`: words for the Cost tab, from `data/cost/display-words.yaml` |
| `src/costing/steps/*.js` | One formula or rule per file: `storedHouse`, `quantities` (M1, M5, M6, M10), `categoryItems` (M7), `costWall` (M2), `difference` (M3), `roundForDisplay` (M4), `split` (M8), `ownPrices` |
| `src/costing/steps/roundToAddUp.js`, `steps/display.js` | M9, and the record's `display` section: every figure and word the Cost tab shows, built from the record alone |
| `src/costSystem/index.js` | `getUnitCosts(items)`: the tool's side of the cost-system seam; `transport.js` is the one wiring line |
| `src/costSystemStandIn/` | Answers in place of the cost system from invented unit costs; deleted when the API exists |
| `data/cost/*.yaml` | Built-in values: settings, stored houses, baselines, assumed walls and foundations, water heater parts, layer rules, taxonomy lookup, display words |
| `data/cost/reference/` | The measures list of 2026-12-11 (IDs and units) the lookup is checked against; the older taxonomy snapshot |
| `scripts/loadCost.js`, `scripts/generateCost.js` | Validate the cost YAML and write `src/data/generated/cost/*.json` (run by `npm run generate`) |
| `docs/methodology/cost-layer.md` | The formulas M1 to M10 and the rules behind every cost figure |
| `docs/cost-system-contract.md` | What the tool assumes of the cost system's API; the document Volta is shown |
| `src/costTab/` | Screen-side helpers: `picksFromPoints` (Points state → design picks), `houseAnswers`, `costStorage` (versioned browser storage), `ownPriceList` |
| `src/components/cost/` | The Cost tab: `CostTab`, `HouseQuestions`, `FoldedHouse`, `useCosting` (runs costing, drops late answers), `Result`, `CategoryDetail`, `OwnPrices`, `HouseGraphic`, `Tip`, `Unavailable`, `CostErrorBoundary`. Reads only the record's `display` and the two words functions (ADR 0009). Its design of record (Ryan, 2026-12-22) is the polish round's combined build: local tag `design-of-record/cost-tab-2026-12-22`, screenshots and notes in `docs/superpowers/tmp/cost-tab-polish/design-of-record/`. Until it is built on `dev`, `dev` shows the earlier look (Design D in the R2 Reveal flow). Check screenshots against the design of record, not only tests |

## Wall Types

The wall builder supports five assembly types:
- **Single stud** (wood) — parallel-path calculation + boundary layers
- **Double stud** (wood) — two stud rows + isothermal gap
- **Service wall** — interior 2x4 service cavity (toggle on single/double stud)
- **Steel frame** — NBC K-factor weighted method
- **ICF** — insulated concrete forms, pure series sum

## ECP Categories

Eight scoring categories, each with point thresholds from NBC 2020 Tables 9.36.8.4–9.36.8.10:
- Above-Ground Walls, Below Grade Walls, Windows/Doors, Airtightness
- Hot Water (Electric), Hot Water (Non-Electric) — mutually exclusive
- Ventilation (HRV/ERV), Heated Volume

## Skills

- `.claude/skills/ecp-telemetry/` — pull and summarize the anonymous print telemetry (CSV export via `op-with`; no direct DB access from bae). Read its SKILL.md before touching telemetry data.

## Documentation

| Doc | Content |
|-----|---------|
| [README.md](README.md) | Project overview, getting started, project structure |
| [docs/architecture.md](docs/architecture.md) | Component tree, data flow, state management |
| [docs/data-layer.md](docs/data-layer.md) | ecpData.js API, exports, calculation details |
| [docs/data-pipeline.md](docs/data-pipeline.md) | YAML → JSON pipeline, adding materials, updating thresholds |
| [docs/common-tasks.md](docs/common-tasks.md) | Operational runbook (deploy, update text, bust cache, etc.) |
| [docs/components.md](docs/components.md) | All React components — props, state, behaviors |
| [docs/styling.md](docs/styling.md) | CSS variables, theming, responsive breakpoints |
| [docs/infrastructure.md](docs/infrastructure.md) | Vite config, PWA, deployment |
| [docs/methodology/cost-layer.md](docs/methodology/cost-layer.md) | Cost layer formulas M1 to M10, checked by Ryan |
| [docs/cost-system-contract.md](docs/cost-system-contract.md) | Assumed cost-system request and response, with questions for Volta |

## Versioning

**Before every push to `staging` or `main`, always:**

1. Bump the patch version in `package.json` (e.g. `1.0.1` → `1.0.2`)
2. Update the footer constants near the top of `src/App.jsx` to match — both the version number and today's date:
   ```jsx
   const APP_VERSION = '1.0.2'
   const APP_UPDATED = 'YYYY-MM-DD'
   ```
   `APP_VERSION` is also what the print telemetry records as `app_version`.
3. On a minor or major bump, update the "Generated by ECP Calculator vX.Y" footer in `src/components/PrintSummary.jsx` too.

Use semantic versioning: patch (`x.x.N`) for bug fixes and minor updates, minor (`x.N.0`) for significant new features.

## Conventions

- When modifying YAML materials, always regenerate JSON and commit both
- When modifying thresholds in `generate.js`, regenerate and run tests
- CSS changes should use existing custom properties where possible
- Wall builder uses FieldGroup numbered cards for visual grouping
- ExcelJS is a dev dependency but dynamically imported at runtime (code-split)
