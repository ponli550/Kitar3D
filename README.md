# Kitar3D

**Snap. Kitar. Jangan buang.** (Snap. Cycle. Don't throw away.)

Kitar3D is a hackathon project for ATOX x Watcha x TAMAPUSC "Build for Malaysia" (5-6 Dec 2026, Asia Pacific University), entered in Track 03 Climate Resilience & Circular Cities and the Hi3D special track. "Kitar" is Malay for "cycle", as in *kitar semula* (recycle).

**Status: planning. Nothing is built yet.** This repository currently holds the research and the plan.

## The problem

Malaysia generates 12.2 kg of e-waste per person a year, the third highest in ASEAN and well above the global average of 7.8 kg. Less than a quarter of it is recycled. Small appliances such as fans, kettles and rice cookers fall outside the planned take-back scheme, which covers six large items. People throw them away instead of repairing them because they can't see inside, can't tell which part failed, and can't tell whether the fix is worth it.

Sources for these figures are listed in `plan.txt` and `evidence/README.md`.

## What it does

You photograph a broken appliance and get suggestions on every path:

| Path | What you get | Format |
|---|---|---|
| Repair | The likely failed part and a step-by-step teardown | 3D view in the browser |
| Sell or reuse | Where to sell or give it away | Text card with search links |
| Upcycle | An idea for making something new from the parts | Text steps |
| Recycle | Where each part should go | Text cards with map links |
| Burn or landfill | What happens to the material on that path | 2D diagram |

The decision screen also compares burning with fixing. For the demo fan, burning its plastic yields roughly 3-4 kWh, enough to run the fan for two to three days, while a capacitor costing a few ringgit gives it years more use. These figures are estimates.

## How it works

1. Each appliance model is photographed part by part once. Hi3D turns the photos into 3D parts.
2. A JSON file describes the parts, the joints between them, each part's material and where it should go at end of life. This file is the single source of truth.
3. One AI vision call on the user's photo returns suggestions for all paths as JSON.
4. The 3D teardown, the cards and the diagram are all drawn from that JSON.

Numbers shown to the user, such as energy and emissions, come from a fixed table with sources. Links are built in code from templates. The AI does not write numbers or links.

## Safety

- The app requires the user to unplug the appliance before any teardown step, and to discharge the capacitor.
- Microwaves, air-conditioners and other high-voltage appliances are out of scope.
- Upcycling ideas use non-electrical parts only.
- Plastic marked as flame retardant is never routed to burning or general waste.

## Repository contents

- `plan.txt`: the hackathon briefing, idea research, the chosen direction, the feature tiers and sources. The last section sums up the current state.
- `evidence/`: screenshots of the source articles behind the problem research, with an index in `evidence/README.md`.
