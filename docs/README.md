# Kitar3D documents

Start here. Each document covers one thing.

| Document | What it is | State |
|---|---|---|
| [backend.md](backend.md) | The backend as it is built today: pipeline, endpoints, rules, tests | Built and tested |
| [agent-loop.md](agent-loop.md) | Design for the AI agent loop, its tools and the trace | Design only, not built |
| [connectors.md](connectors.md) | Hi3D through a user's own account, and Kitar3D as an MCP server | Design only, not built |
| [../plan.txt](../plan.txt) | Hackathon briefing, research, feature tiers, timeline | Living document |
| [../evidence/README.md](../evidence/README.md) | Source articles behind the problem research | Done |

Where the plan and these documents disagree about how the software works, these documents are newer. The plan remains the reference for scope, tiers and the timeline.

## Where things stand (5 Dec 2026, evening)

| Part | State | Owner |
|---|---|---|
| Backend base: analysis, paths, rules | Built, 22 tests pass, run against the real ILMU service | Irfan |
| Hi3D API client | Built; signs in for real; the API account has 0 credits, so nothing has been generated | Irfan |
| Encrypted team keys | Built | Irfan |
| Agent loop, tools, trace | Designed in [agent-loop.md](agent-loop.md) | Neoh, Celine |
| Page (upload, trace panel, cards) | Not started | Not assigned |
| 3D fan view | Not started; no mesh files exist | Not assigned |
| Hi3D connector (own account) | Designed; sign-in not tested | Not assigned |
| Kitar3D MCP server | Designed | Not assigned |

Submissions close at 11:30 on 6 Dec. The page and the 3D fan view have no owner, and the demo cannot run without them.

## Corrections to the plan

The plan was written before the backend ran. These points in it are now out of date:

- The AI model is chosen: ILMU, with `ilmu-vision-v1.3` for photos and `ilmu-v3.1` for text and tool calling.
- A step takes about 0.5 to 2.5 seconds, not "several seconds". Eight steps take roughly 10 to 20 seconds, not 40 to 80.
- The backend computes 4.1 kWh and 75 hours for burning the fan's plastic, from estimated part masses. The plan says 65 hours in places. Weigh the real fan and use one figure everywhere.
- Hi3D has two separate credit pools. See [connectors.md](connectors.md).
- The sell path and the "what happens if" numbers were moved down to Good in the plan, but the backend already has both.
