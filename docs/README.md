# Kitar3D documents

Start here. Each document covers one thing.

| Document | What it is | State |
|---|---|---|
| [architecture.md](architecture.md) | How the web app, the backend, the Worker and the AI services fit together | As built, 6 Dec 2026 |
| [methods.md](methods.md) | How each answer is reached (the 50% rule, the 13 rules, the design check) and how it was tested | As built, 6 Dec 2026 |
| [ai-integrations.md](ai-integrations.md) | Which AI services are called, for what, and what keeps each from deciding alone | As built, 6 Dec 2026 |
| [design-system.md](design-system.md) | The look, the tokens, the shared classes and the component rules | As built, 6 Dec 2026 |
| [backend.md](backend.md) | The backend as it is built today: pipeline, endpoints, rules, tests | Built and tested |
| [agent-loop.md](agent-loop.md) | Design for the AI agent loop on the repair path | Design only; the newer two-agent design is in `plan.txt` |
| [connectors.md](connectors.md) | Hi3D through a user's own account, and Kitar3D as an MCP server | Design only, not built |
| [slides.md](slides.md) | What goes on each pitch slide, with sources, and what is still missing | Brief, slides not made |
| [ui-prompts.md](ui-prompts.md) | Nine complete prompts for different versions of the interface | Written |
| [../web/README.md](../web/README.md) | The interface in Storybook: rules, components, what is not built | 10 components, 39 story tests pass |
| [../plan.txt](../plan.txt) | Hackathon briefing, research, feature tiers, timeline | Living document |
| [../evidence/README.md](../evidence/README.md) | Source articles behind the problem research | Done |

The four documents dated 6 Dec 2026 describe the software as built and are newer than the status table and the "design only" notes further down this page.

Where the plan and these documents disagree about how the software works, these documents are newer. The plan remains the reference for scope, tiers and the timeline.

## Direction (settled 6 Dec 2026)

Kitar3D serves both households and organisations. Households and students get the two-agent flow: diagnosis, then repair or upcycling (the last section of `plan.txt`). Organisations get the report on written-off equipment. Both use the same parts data and the same rules, and both end with licensed recovery for what cannot be used. The pitch leads with the household flow and uses the organisation report to show scale.

## Where things stand (6 Dec 2026, morning)

| Part | State | Owner |
|---|---|---|
| Backend: written-off device path, fleet report | Built, 37 tests pass, run once against the real ILMU service | Irfan |
| Device data: laptop, desktop PC, smartphone, inkjet printer, microwave oven | Entered from published tables, with links | Irfan |
| Factors: recovery, burning, grid, dioxins | Entered where a source exists; circuit boards, batteries and displays have none | Irfan |
| Backend: repair path (fan) | Built and tested; the demo story | Irfan |
| Backend: diagnosis agent loop with trace (#3), repair-worth 50% rule (#4) | Built, tested with a scripted stand-in model; not yet run against the real ILMU service. Fan labour cost has no source yet, so shop-repair faults return "cannot decide" | Neoh |
| Hi3D API client | Built; the API account has 0 credits, so nothing has been generated | Irfan |
| Pitch slides | Brief rewritten for the new direction in [slides.md](slides.md) | Bashirah |
| Interface components (Storybook, `web/`) | 10 components built from backend data; no page assembled | Not assigned |
| 3D view | Not started; no 3D model exists | Not assigned |

Submissions close at 11:30 on 6 Dec. The page has no owner. Without it the demo is the report output from the backend.

## Corrections to the plan

- The direction changed; see above and the last section of `plan.txt`.
- Burning the fan's plastic now works out to 3.5 kWh and 64 hours of fan use, not 4.1 kWh and 75 hours. The earlier figure used the team's own estimates for heating value and plant efficiency; the new one uses published values (Netsch et al. 2024; US EPA WARM). The plan also says 65 hours in places. Use 3.5 kWh and 64 hours.
- The AI model is ILMU: `ilmu-vision-v1.3` for photos and `ilmu-v3.1` for text.
- Hi3D has two separate credit pools. See [connectors.md](connectors.md).
