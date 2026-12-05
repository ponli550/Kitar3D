# Kitar3D web

The user interface, built component by component in Storybook. There is no finished page yet: `src/App.tsx` only shows one diagram.

```
pnpm install
pnpm storybook                      # http://localhost:6006
pnpm exec storybook tools test run  # story tests and accessibility checks
pnpm fixtures                       # refresh src/fixtures from the backend
```

## Rules for this folder

- **Class-based CSS only.** Each component has a `.css` file beside it. Class names start with `k-`. No inline styles, no Tailwind, no CSS-in-JS.
- **Tokens only.** Colours, spacing, type sizes and motion come from `src/styles/tokens.css`. A component file contains no colour or pixel value of its own, except layout widths.
- **No typed-in data.** Stories read `src/fixtures/*.json`, which `scripts/capture-fixtures.mjs` writes by calling the backend. A value the backend does not have is `null`, and the component shows "Not measured yet".
- **One story per state**, with a `play` function where the component can be clicked.

## Components

| Component | Shows |
|---|---|
| `Figure` | One number with unit, tags and source; says so when the value is missing |
| `DecisionBadge` | Who decided: AI, code, or input/output |
| `FlowDiagram` | A run as rows of nodes; `flows.ts` holds the two workflows designed by the team |
| `RuleLog` | What each rule did to an answer |
| `SafetyGate` | Unplug, wipe the drive, do not open, high voltage |
| `PartsTray` | The parts of a device with their flags |
| `OptionCard` | One option for a device that is not worth fixing |
| `WhatIfPanel` | The burning and landfill simulation, always under its banner |
| `RecipeCard` | An upcycling recipe, offered or refused |
| `FleetReport` | An asset list turned into totals |

## Not built

Photo upload, the agent's questions, the verdict by repair cost against new price, the upcycling design, the concept image, the Hi3D approval and the 3D view. The backend does not produce data for most of these yet, so they have no stories.

## Running the page

```sh
node ../backend/src/server.js   # backend on :8787 (stand-in AI without ILMU_API_KEY)
pnpm dev                        # the page; /api is passed on to the backend
```

Set `KITAR3D_API` to point the page at a backend on another port.

- `src/api.ts` is the only file that calls the backend. `src/App.tsx` holds all state.
- `src/pages/*` are props-only views, each with stories built from captured responses.
- The "One item" page needs `/api/agent/*` (branch `feat/agent-loop-and-repair-worth`); the upcycle studio
  needs `/api/upcycle/*`, `/api/design/check` and `/api/concept` (branch `upcycle-agents`). On a backend
  without them the page says which part is missing instead of failing silently.
- Fixtures from those branches: `BACKEND_DIR=<checkout>/backend pnpm fixtures` captures only what that
  checkout adds.
