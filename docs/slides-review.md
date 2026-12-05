# Pitch deck review, 6 December 2026

Reviewed: `Kitar3D Pitch Deck (6).pdf`, 28 slides, against the merged `main` (`da78dac`).

Most of the deck is accurate and sourced. Six slides are out of date after today's merges, and one slide
still has placeholders. The deck's 258-device worked example was run again on the merged server and every
figure matches: 1,333 kg, 215 kg of parts kept, 1,676 to 2,073 kg CO2e, 1,645 parts with no price.

## Must fix

| Slide | The deck says | True now | Change |
|---|---|---|---|
| 10 | 37 automated tests | 90 backend tests, and 171 UI stories | Replace the number |
| 10 | "No 3D model generated yet" | One model was made with Hi3D: 2 jobs, 49 credits | Replace the footer line |
| 4, 10, 16, 17, 21 | 12 rules | 13 rules. The upcycle merge added `checkedDesignOnly` | Say 13 everywhere. On slide 17 add: `checkedDesignOnly`: a design is shown only after it passes the design check |
| 12 | "its 37 tests" | 90 | Replace the number |
| 27 | "no model generated yet" | A model exists | Replace with the line under "Text to paste" below |
| 27 | "Hi3D proof: [add model link or screenshot]" | Placeholder | Link: https://www.hi3d.ai/3d-model/284aa4cacd524f3998f6880df477c647. Screenshot: `docs/hi3d-proof/showcase-picture-and-model.png` |
| 27 | "[Team: list the AI assistants used for code and docs]" | Placeholder | Fill in, or remove the line |
| 27 | 37 automated tests | 90 | Replace the number |

## Should fix

| Slide | Issue | Change |
|---|---|---|
| 9 | Households are shown as "Later… the team's two-agent design" | It is built and was run live today. Say "Built: a repair check (the 50% rule), then upcycling" |
| 4 | "That is its only job on this path" | True for the asset-list path only. On the household path the AI also chooses the next question and tool. Keep the slide, but do not say it about the whole product |
| 6 | "Each device is one AI call to ILMU" | True for the asset-list path. The household agent takes up to 8 steps |
| 6 | "45 credits, about USD 0.90" | The source is the API price noted in `plan.txt`. Today's model was paid from personal Hi3D points, which may be priced differently. Add "API list price" |
| 1 | Hi3D appears only in the tag line | The team entered the Hi3D track. Add one slide or panel: picture, then 3D model, with the job ids and credits |
| 12 | "Neoh… the broken-part 3D feature" | That feature is a design on an unmerged branch. Say "designed" |

## Checked and correct

- Slides 2, 5, 15: the e-waste figures and the AM 2.7 paragraphs match the sources kept in the repo. The
  news articles themselves were not opened again today.
- Slides 3, 16, 18, 22 to 25: match the code. "Works without the AI too" is true: the fleet report is
  code only.
- Slides 7, 8: the prices add up (3 × 6,000 + 10 × 1,200 + 5 × 3,600 = RM48,000) and both slides are
  labelled as the team's proposal.
- Slide 22: saved recipes are listed as planned. A browser-only version now exists; "planned" is still
  fair for accounts.
- Slide 27, "6 appliance part files": correct. Five device types plus the standing fan.

## The gap between the deck and the demo

The deck pitches organisations only. The live demo that works end to end today is the household path:

```
Malay symptom → ILMU asks a question → code gives the verdict
   "hum, not spinning"      → Fix it yourself, 12% of a new unit
   "burnt smell and smoke"  → Not worth fixing, 233% of a new unit → upcycle design → cost sheet
```

- If the demo shows the fan, add one slide: "The same engine, one item at a time", with the two verdicts
  above. Otherwise the judges see two different products.
- If the demo shows only the asset list, the deck is consistent once the fixes above are made.

## Figures the deck may use

All from the merged `main` or from today's runs.

| Claim | Figure | Where it comes from |
|---|---|---|
| Fan that hums but does not spin | Fix it yourself, 12% of a new unit (11.6%) | Live run with ILMU |
| Fan with a burnt smell and smoke | Not worth fixing, 233% of a new unit | Live run with ILMU |
| The line | 50% of the price of a new unit | Code rule |
| New fan price | RM129, KHIND SF1682SE, checked 6 Dec 2026 | Fan data file |
| Shop labour cost | No sourced figure, so "take it to a shop" is never the verdict | Fan data file |
| Small organisation example | 10 laptops, 5 desktop PCs, 20 phones: 35 devices, 83.4 kg, 19.6 kg kept in use by selling parts | Live fleet call |
| Hi3D | 2 jobs, 49 credits: picture 4, 3D model 45 | `backend/data/hi3d-usage.jsonl` |
| Hi3D model | 1,988,330 triangles from Hi3D; 150,000 in the web copy, 4.5 MB | `docs/hi3d-recipe.md` |
| Tests | 90 backend tests; 171 UI stories with no accessibility violations | Today's runs |
| Rules | 13 | `backend/src/hooks.js` |

## Do not claim

- A concept picture made live in the app. The server has no image service set, so that step shows none.
- The in-app "Make it 3D" button finishing a job. The API account has 0 credits; the model was made
  through the Hi3D connector on a personal account.
- Forecasting, accounts, sign-in, or Kitar3D as a connector for AI apps. None is built.
- AI cost tracking. Hi3D credits are recorded; ILMU calls are not.

## Text to paste

Slide 10 footer:

> Hi3D: one object taken from picture to 3D model during the event, 2 jobs and 49 credits, each price
> approved before the job ran.

Slide 27, "AI inside Kitar3D", last two lines:

> Hi3D: a concept picture and a 3D model of an upcycled fan guard, 49 credits, made through the Hi3D
> connector. The in-app button is built with price approval; its API account has no credits yet.
>
> Hi3D proof: hi3d.ai/3d-model/284aa4cacd524f3998f6880df477c647

New slide, households:

> **The same engine, one item at a time**
> A fan that hums but will not spin: fix it yourself, 12% of a new unit.
> A fan that smells burnt: not worth fixing, 233% of a new unit. Its safe parts go to an upcycle design.
> The AI asks the questions. Code works out the percentage against a sourced price of RM129.
