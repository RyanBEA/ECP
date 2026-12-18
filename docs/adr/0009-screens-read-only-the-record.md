---
adr: 0009
status: amended
governs:
  - src/costing/index.js
  - src/costing/engine.js
  - src/costing/words.js
  - src/costing/steps/display.js
enforced_by:
  - src/structure.test.js
  - src/costing/words.test.js
last_verified: 2026-12-18
---
# 0009 — The record is the only thing a screen reads about cost

**Decided 2026-11-10** (Ryan accepted the module picture: "This all looks good").

## Problem

If a screen does its own arithmetic on costs, a figure on screen can differ from the figure that was checked, and
checking the tool means reading front-end code.

## Decision

`costHouse` is the one function a screen calls, and the record it returns is the one thing a screen reads. A screen
draws and searches what the record holds. It does no cost arithmetic. Nothing outside `src/costing/` imports any
file in it other than `src/costing/index.js`.

## Alternatives considered

- Expose the individual steps to screens. Rejected: every exposed step is another seam to understand, and another
  place a figure can be recomputed differently.

## Consequences

- Anything a screen needs to show must be in the record, so the record grows with the screens.
- The JSON opened to check a figure is the same data the screen drew from (ADR 0005).

## Amended 2026-12-17: two words functions, and the display section

The Cost tab must describe things before any figure exists (the baselines in "Compared with", the folded line of
answers). So a screen may also call `baselineContents(baselineId, partialHouseDetails)` and
`houseSummary(houseDetails)`, both exported from `src/costing/index.js`. They return words, never figures. Everything
a screen shows about a costed house comes from the record's `display` section, which holds every figure and word the
Cost tab shows, already rounded so lists add up (ADR 0014). Screens (`src/components/`, `src/costTab/`,
`src/App.jsx`) import from `src/costing/` only through `src/costing/index.js`; `src/structure.test.js` checks it.

## Amended 2026-12-18: the words functions a screen may call

The Cost tab's restyle added more words that exist before a figure does. The words functions a screen may call,
all exported from `src/costing/index.js`, all returning words and never figures:

- `baselineContents(baselineId, partialHouseDetails)`: what a baseline contains, one line per costed card.
- `houseSummary(houseDetails, { heatPump, baselineId })`: the folded line of the answers. It looks the baseline's
  name up itself, so a screen passes the id and never fetches the name first.
- `houseDescription(houseDetails)`: the five house choices in plain words, for the house graphic's screen-reader label.
- `baselineName(baselineId)`: a baseline's name, for a screen that names one before there is a record.

The What changed rows' words (a layer's name, and "1 in to 2 in XPS") are part of the record's `display` section,
built from `data/cost/display-words.yaml` (`row_words`).
