# Kitar3D documents

Start here. Each document covers one thing.

| Document | What it is | State |
|---|---|---|
| [backend.md](backend.md) | The backend as it is built today: pipeline, endpoints, rules, tests | Built and tested |
| [agent-loop.md](agent-loop.md) | Design for the AI agent loop on the repair path | On hold; design only |
| [connectors.md](connectors.md) | Hi3D through a user's own account, and Kitar3D as an MCP server | Design only, not built |
| [slides.md](slides.md) | What goes on each pitch slide, with sources, and what is still missing | Brief, slides not made |
| [ui-prompts.md](ui-prompts.md) | Nine complete prompts for different versions of the interface | Written |
| [../web/README.md](../web/README.md) | The interface in Storybook: rules, components, what is not built | 10 components, 39 story tests pass |
| [../plan.txt](../plan.txt) | Hackathon briefing, research, feature tiers, timeline | Living document |
| [../evidence/README.md](../evidence/README.md) | Source articles behind the problem research | Done |

Where the plan and these documents disagree about how the software works, these documents are newer. The plan remains the reference for scope, tiers and the timeline.

## Direction (changed 5 Dec 2026)

Kitar3D is now aimed at organisations that hold written-off electrical equipment: government bodies, schools, companies and NGOs. For a device that is not worth repairing it gives two options, reuse or sell the parts and upcycle, sends what is left to licensed recovery, and shows burning and landfill only as a simulation. The household repair path (the standing fan) still works in the backend but is no longer the pitch.

## Where things stand (6 Dec 2026, morning)

| Part | State | Owner |
|---|---|---|
| Backend: written-off device path, fleet report | Built, 37 tests pass, run once against the real ILMU service | Irfan |
| Device data: laptop, desktop PC, smartphone, inkjet printer, microwave oven | Entered from published tables, with links | Irfan |
| Factors: recovery, burning, grid, dioxins | Entered where a source exists; circuit boards, batteries and displays have none | Irfan |
| Backend: repair path (fan) | Built and tested; not part of the pitch | Irfan |
| Backend: diagnosis agent loop with trace (#3), repair-worth 50% rule (#4) | Built, tested with a scripted stand-in model; not yet run against the real ILMU service. Fan labour cost has no source yet, so shop-repair faults return "cannot decide" | Neoh |
| Hi3D API client | Built; the API account has 0 credits, so nothing has been generated | Irfan |
| Agent loop | On hold, see [agent-loop.md](agent-loop.md) | Neoh, Celine |
| Pitch slides | Brief rewritten for the new direction in [slides.md](slides.md) | Bashirah |
| Interface components (Storybook, `web/`) | 10 components built from backend data; no page assembled | Not assigned |
| 3D view | Not started; no 3D model exists | Not assigned |

Submissions close at 11:30 on 6 Dec. The page has no owner. Without it the demo is the report output from the backend.

## Corrections to the plan

- The direction changed; see above and the last section of `plan.txt`.
- Burning the fan's plastic now works out to 3.5 kWh and 64 hours of fan use, not 4.1 kWh and 75 hours. The earlier figure used the team's own estimates for heating value and plant efficiency; the new one uses published values (Netsch et al. 2024; US EPA WARM). The plan also says 65 hours in places. None of these is part of the pitch any more.
- The AI model is ILMU: `ilmu-vision-v1.3` for photos and `ilmu-v3.1` for text.
- Hi3D has two separate credit pools. See [connectors.md](connectors.md).
