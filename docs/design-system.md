# Design system

The look, the tokens, the shared classes and the rules for components in `web/`. The folder's own working rules are in [../web/README.md](../web/README.md).

## The idea

The interface looks like a repair-shop job card and a government asset form: paper, ink, hairline rules, square corners, one asset-tag yellow, and rubber stamps. It was chosen so the product does not look like a generic AI app, and because both audiences, a household at a repair counter and an asset officer with a write-off form, already read this kind of sheet.

Two colours carry meaning everywhere: violet ink marks what the AI decided and green ink marks what code decided. A reader can tell at a glance who is responsible for any line.

There is one theme. No dark mode exists.

## Tokens

All in `web/src/styles/tokens.css`. The rule is that a component file contains no colour or size of its own, except layout widths. It is not fully kept: a check on 6 Dec found one raw colour in CSS (`Landing.css`), a few in TypeScript (the 3D stage and the drawing export), and about 100 pixel values that are not layout widths, mostly fixed viewer heights, shadows, 3D offsets and ruled-paper backgrounds.

### Colour

| Token | Value | Use |
|---|---|---|
| `--k-bg` | `#efe9dc` | Paper, the page |
| `--k-surface` | `#f7f3e9` | A form sheet |
| `--k-surface-2` | `#e6dfcf` | A shaded form cell |
| `--k-line` | `#1b1a17` | Ink rule |
| `--k-line-soft` | `#b9b09c` | Pencil rule |
| `--k-text` | `#171613` | Text |
| `--k-muted` | `#524c42` | Secondary text |
| `--k-accent` | `#f2c00f` | Asset-tag yellow, always under ink text |
| `--k-accent-ink` | `#171613` | Text on yellow |
| `--k-ai`, `--k-ai-bg` | `#3f27a8`, `#e2dcf7` | The AI decided |
| `--k-code`, `--k-code-bg` | `#0b5a3c`, `#d6e8dc` | Code decided |
| `--k-io-bg` | `#f7f3e9` | Input and output |
| `--k-warning`, `--k-warning-bg` | `#7a4300`, `#fae3a0` | Warning |
| `--k-danger`, `--k-danger-bg` | `#9c160d`, `#f5d8d1` | Danger, refusal |

### Space, lines, corners

| Token | Value |
|---|---|
| `--k-space-1` to `--k-space-6` | 4, 8, 12, 16, 24, 32 px |
| `--k-rule`, `--k-rule-heavy` | 1 px, 2 px |
| `--k-radius`, `--k-radius-sm` | 0. Corners are square |

### Type

| Token | Value | Use |
|---|---|---|
| `--k-font` | Barlow | Body text |
| `--k-font-display` | Barlow Condensed | Titles and buttons, in capitals |
| `--k-font-num` | IBM Plex Mono | Numbers, tags, sources |
| `--k-text-xs` to `--k-text-xl` | 0.75, 0.875, 1, 1.375, 2 rem | Sizes |

Fonts are bundled with the app (`@fontsource`), not fetched from another site.

### Motion

`--k-ease` (`cubic-bezier(0.22, 1, 0.36, 1)`), `--k-fast` 160 ms, `--k-slow` 480 ms. All animation and transition is switched off when the reader asks for reduced motion.

## Shared classes

In `web/src/styles/base.css`. Every class name starts with `k-`.

| Class | What it is |
|---|---|
| `.k-card` | A form sheet: ink border, no shadow, no rounding |
| `.k-title` | A heading that reads like the title bar of a printed form |
| `.k-muted` | Smaller secondary text |
| `.k-tag`, `--warning`, `--danger` | A small printed label, not a pill |
| `.k-button` | Yellow, ink border, a hard offset shadow that closes when pressed |
| `.k-stamp` | A rubber stamp, tilted, for verdicts and the simulation banner |
| `.k-stack` | A vertical stack with even gaps |

Focus is a 2 px ink outline with a yellow halo, the same on every control.

## Rules for components

- Class-based CSS only. Each component has a `.css` file beside it. No inline styles, no utility framework, no CSS-in-JS.
- Tokens only, as above.
- No typed-in data. Stories read `src/fixtures/*.json`, which a script captures from the backend. A value the backend does not have is `null`, and the component says "Not measured yet".
- Props only. Components and pages do not fetch; `App.tsx` does. Two exceptions: `SettingsView` links to `/api/hi3d/connect` for the Hi3D sign-in, and `UpcycleView` reads the 3D canvas from the page to export the drawing.
- One story per state, with a `play` function where the component can be clicked (`FleetView` has buttons but no `play` yet).
- Accessibility failures are test errors, not warnings.

## Components

41 components in `web/src/components/`, grouped by job.

| Group | Components |
|---|---|
| Start and input | `StartForm`, `PhotoDrop`, `SymptomField`, `QuestionCard`, `PreferenceForm`, `InventoryPicker`, `AssetListForm`, `OrgTypeSelect` |
| Who decided, and why | `DecisionBadge`, `RuleLog`, `TraceList`, `FlowDiagram`, `DesignCheck` |
| Verdict and cost | `VerdictCard`, `CostSheet`, `PriceWhatIf`, `Figure`, `OptionCard` |
| Safety | `SafetyGate`, `SmallScreenNotice` |
| Repair | `RepairSteps`, `JobCard`, `PartsSheet`, `PartsTray`, `RecoveryList` |
| Upcycle design | `DesignSheet`, `DesignViews`, `DesignModel3D`, `IdeaSketch`, `RecipeCard`, `SavedRecipes`, `UnknownItem` |
| Picture and 3D | `ConceptPanel`, `Make3DPanel`, `ModelViewer`, `Hi3dShowcase`, `ConnectorGuide` |
| What if, and organisations | `WhatIfPanel`, `EndScenes`, `ScrollScene`, `FleetReport` |

Pages in `web/src/pages/`: `Landing`, `DiagnosisView`, `UpcycleView`, `WrittenOffView`, `FleetView`, `SettingsView`, inside `Shell`.

## Storybook

Storybook 11 with the React and Vite framework, stories written with CSF Factories. Add-ons: accessibility, docs, Vitest, and Chromatic's (installed but no Chromatic project is connected).

| Command, in `web/` | What it does |
|---|---|
| `pnpm storybook` | Opens Storybook on port 6006 |
| `npx storybook tools test run` | Runs every story as a test |
| `npx storybook tools test run --changed` | Runs the stories a change affects |

Last result, 6 Dec 2026: 207 stories pass with no accessibility violations.

## Breakpoints

Layouts change at 900, 820, 720, 560 and 420 px. The product is meant for a laptop; below 900 px `SmallScreenNotice` asks the visitor to use one.

## Known gaps

- At 375 px the Settings page overflows sideways by 97 px and the unknown-item card by 65 px; `Make3DPanel` and `StartForm` overflow by under 20 px. From 768 px up no overflow was found, apart from a 21 px label in `CostSheet` that may be intended.
- Only Chromium was checked. Firefox and WebKit were not.
- No visual snapshots are kept, so a change in colour or spacing is not caught by a test.
