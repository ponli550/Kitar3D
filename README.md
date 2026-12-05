# Kitar3D

**Snap. Kitar. Jangan buang.** (Snap. Cycle. Don't throw away.)

Kitar3D is a hackathon project for ATOX x Watcha x TAMAPUSC "Build for Malaysia" (5-6 Dec 2026, Asia Pacific University), entered in Track 03 Climate Resilience & Circular Cities and the Hi3D special track. "Kitar" is Malay for "cycle", as in *kitar semula* (recycle).

**Status: backend built, no user interface yet.** The backend has run end to end against the real ILMU service: it read a photo of a fan, named the brand on it, and matched the described symptom to a fault. The Hi3D client is written but has not yet made a real call. See [Backend](#backend).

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

The decision screen also compares burning with fixing. For the demo fan, burning its plastic yields roughly 4 kWh, enough to run the fan for about 75 hours (about a week of normal use), while a capacitor costing a few ringgit gives it years more use. These figures are estimates.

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

- `docs/`: how the software works and what is designed next. Start at [docs/README.md](docs/README.md).
- `backend/`: the backend service.
- `plan.txt`: the hackathon briefing, idea research, the chosen direction, the feature tiers and sources. The last section sums up the current state.
- `evidence/`: screenshots of the source articles behind the problem research, with an index in `evidence/README.md`.

## Backend

`backend/` is a Node service with no dependencies (Node 20 or later).

```
cd backend
cp .env.example .env    # add ILMU_API_KEY (and Hi3D keys); without the ILMU key a keyword stand-in answers
npm start               # http://localhost:8787
npm test
```

| Endpoint | What it does |
|---|---|
| `POST /api/analyze` | Takes a photo (base64) and/or text, returns what the item is and a session id |
| `POST /api/aspect/:name` | Runs `repair`, `sell`, `recycle` or `end_of_life` and returns the checked suggestion, the rule log and the 3D model state |
| `POST /api/feedback` | Saves whether it worked and returns the next path to try |
| `GET /api/models/:id` | Returns an appliance model: parts, joints, faults |
| `GET /api/health` | Shows whether the real AI or the stand-in is in use |
| `POST /api/hi3d/generate` | Turns a user's photo into a 3D model (GLB). Returns the price first; runs only when that price is sent back as `approve_credits` |
| `POST /api/hi3d/split` | Splits a 3D model into parts, with the same price approval |
| `GET /api/hi3d/task` | Status and download link of a Hi3D job |
| `GET /api/hi3d/balance` | Hi3D credits left, and credits spent since the server started |

The AI is asked only which known fault fits and for a short summary. Steps, links and numbers are built by code from the model file and a table of sourced figures. Every suggestion then passes a set of rules (`src/hooks.js`) that approve it, rewrite it, ask the user a question, or deny it. Each response carries the rule log.

Hi3D calls cost credits, so the server sends nothing until the caller approves the exact price, checks the balance first, and stops at a spending cap (`HI3D_MAX_CREDITS_PER_RUN`).

What is not done: the Hi3D client is tested only against a local stand-in server, not the real service; the ILMU run used one fan photo and one symptom, which is not an accuracy test; `upcycle` is a placeholder; the endpoints have no login or rate limit; part masses and most part prices are estimates; the repair steps have not been checked by a repair technician.

### API keys for team members

The keys in `backend/.env` are kept in the repository only in encrypted form, in `backend/secrets/env.enc.json`. To get a working `.env`:

1. Get the file `kitar3d-team.key` from the team lead through a private channel, and put it in `backend/`.
2. Run `node scripts/secrets.mjs decrypt` inside `backend/`.

After changing `.env`, run `node scripts/secrets.mjs encrypt` and commit the new `env.enc.json`. Encrypting needs only the public key, which is in the repository.

The file is encrypted with ML-KEM-1024 (the post-quantum standard FIPS 203) and AES-256-GCM. `kitar3d-team.key` must never be committed or posted in a public place: anyone who has it can read the keys.
