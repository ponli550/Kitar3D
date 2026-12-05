# Kitar3D

**Snap. Kitar. Jangan buang.** (Snap. Cycle. Don't throw away.)

Kitar3D is a hackathon project for ATOX x Watcha x TAMAPUSC "Build for Malaysia" (5-6 Dec 2026, Asia Pacific University), entered in Track 03 Climate Resilience & Circular Cities and the Hi3D special track. "Kitar" is Malay for "cycle", as in *kitar semula* (recycle).

**Status: backend built, interface components in Storybook, no assembled page yet.** The organisation report runs end to end; the household repair path runs for one appliance (a standing fan). The two AI agents described below are designed and partly built. No 3D model has been generated. See [Backend](#backend).

## Two ways in, one product

Kitar3D answers one question about an electrical device that has stopped working: is it worth repairing, and if not, what is the best thing to do with its parts?

| | Households and students | Organisations |
|---|---|---|
| Starts with | A photo and a symptom, in Malay or English | An asset list of written-off equipment |
| First answer | Worth repairing or not, and who should repair it | Each device opened into its parts |
| Then | A repair guide, a job card for a shop, or upcycling | Reuse or sell the parts, upcycle, licensed recovery |
| Output | Steps the user can follow | A report with mass, carbon and hazards |

Both end at the same place for a device that is not worth repairing: electrical parts go to a scrap buyer or licensed e-waste recovery, safe parts can be upcycled, and burning or landfill is shown only as a simulation that Kitar3D never recommends.

## The problem

**At home.** Malaysia generates 12.2 kg of e-waste per person a year, the third highest in ASEAN, and less than a quarter is recycled. People throw small appliances away instead of repairing them because they cannot see inside, cannot tell which part failed, and cannot tell whether the fix is worth it.

**In organisations.** Government offices, schools and companies end up with laptops, PCs, phones and printers that are not worth repairing. In government this is a formal status, *tidak ekonomi dibaiki*, and disposal follows the Treasury procedure AM 2.7. That procedure classes computers, printers and phones as e-waste (para 13.1), asks for usable spare parts to be removed first (para 20.2.3), and still lists burying, burning and dumping as a last resort (para 20.1). The device is handled as one lump. We found no public figure for how many such assets are written off each year.

Sources are in [docs/slides.md](docs/slides.md), `backend/data/factors.json` and `evidence/README.md`.

## What it does

**Agent 1: diagnosis.** It finds the faulty part from a photo, a symptom and follow-up questions. Code, not the AI, then picks one of three outcomes from the repair cost against the price of a new item, and from whether the part is safe to handle:

| Outcome | When | What the user gets |
|---|---|---|
| DIY repair | The part is safe to replace and costs under 50% of a new item | A step-by-step teardown guide |
| Shop repair | Not safe to do yourself, part and labour under 50% | A job card for a repair shop |
| Not worth fixing | Anything else | Agent 2 |

**Agent 2: upcycling.** Electrical parts are never upcycled. For the safe parts, the agent asks what materials and tools the user owns, writes a design, and revises it from a concept picture until the user is satisfied. Code checks that the design uses only owned items and no electrical part. Hi3D then turns the approved picture into a 3D model, once, after the price is approved.

**For organisations.** An asset list becomes a report: for each device type, the parts that can be reused or sold, the recipes for upcycling, the mass that goes to licensed recovery and the carbon that avoids, the hazards inside, and the rows that could not be matched. For government and schools the report quotes AM 2.7 and shows no marketplace links.

**What if it were burned or dumped.** A simulation only, marked "not recommended"; no path leads to it.

Where no published figure exists, Kitar3D says so and counts the mass as "not counted". For a laptop that is two thirds of its mass, because circuit boards, batteries and display panels have no published carbon figure per kilogram.

What is built and what is not: the organisation report, the fan repair path with its safety rules, and the upcycling recipes written by the team are built. The agent loop, the 50% rule, the design, the concept picture and the Hi3D step are tracked as issues #3 to #8 and are not built yet.

## How it works

1. A JSON file per device type lists its parts, each part's material and mass, and where the figure came from.
2. An AI vision or text call names the device and, on the repair path, picks the fault from a known list.
3. Code works out the options and the report from the device file and a table of sourced factors.
4. A set of rules checks every answer before it is returned.

The AI does not write numbers, prices, steps or links.

## Safety

- A device that holds a dangerous charge, such as a microwave oven, is never opened: no parts, no recipes.
- Battery packs, chargers and power supplies are never opened.
- A storage drive is held back from sale or upcycling until the user confirms it has been wiped.
- Nothing recommends burning or landfill.
- On the repair path, steps are withheld until the user confirms the appliance is unplugged.

## Repository contents

- `docs/`: how the software works and what is designed next. Start at [docs/README.md](docs/README.md).
- `backend/`: the backend service.
- `plan.txt`: the hackathon briefing, idea research, the chosen direction, the feature tiers and sources. The last section sums up the current state.
- `evidence/`: screenshots of the source articles behind the problem research, with an index in `evidence/README.md`.

## Backend

`backend/` is a Node service with no dependencies (Node 24.7 or later).

```
cd backend
cp .env.example .env    # add ILMU_API_KEY (and Hi3D keys); without the ILMU key a keyword stand-in answers
npm start               # http://localhost:8787
npm test
```

| Endpoint | What it does |
|---|---|
| `POST /api/analyze` | Takes a photo (base64) and/or text, returns what the item is and a session id |
| `POST /api/aspect/:name` | Runs `sell_parts`, `upcycle`, `recycle` or the `end_of_life` simulation (for a repairable appliance also `repair` and `sell`) and returns the checked suggestion and the rule log |
| `POST /api/fleet` | Takes an asset list (items or CSV text) and returns totals per device type, with rows it could not match |
| `POST /api/feedback` | Saves whether it worked and returns the next path to try |
| `GET /api/models/:id` | Returns an appliance model: parts, joints, faults |
| `GET /api/health` | Shows whether the real AI or the stand-in is in use |
| `POST /api/hi3d/generate` | Turns a user's photo into a 3D model (GLB). Returns the price first; runs only when that price is sent back as `approve_credits` |
| `POST /api/hi3d/split` | Splits a 3D model into parts, with the same price approval |
| `GET /api/hi3d/task` | Status and download link of a Hi3D job |
| `GET /api/hi3d/balance` | Hi3D credits left, and credits spent since the server started |
| `POST /api/concept` | Takes an upcycle session (or a design JSON and the user's inventory) and returns a 2D concept image of its design, or a clear state when there is none |
| `POST /api/concept/revise` | Takes the user's typed change; the upcycle agent revises the design, code checks it, and a new image is made |
| `GET /api/concept` | One version of a design and its image, for the history strip and for Hi3D |

The AI is asked only which known fault fits and for a short summary. Steps, links and numbers are built by code from the model file and a table of sourced figures. Every suggestion then passes a set of rules (`src/hooks.js`) that approve it, rewrite it, ask the user a question, or deny it. Each response carries the rule log.

Hi3D calls cost credits, so the server sends nothing until the caller approves the exact price, checks the balance first, and stops at a spending cap (`HI3D_MAX_CREDITS_PER_RUN`).

What is not done: there is no page; no image model has been chosen for the concept image; no 3D model has been generated, and the Hi3D client is tested only against a local stand-in server; the device masses come from products made between 2005 and 2016; the recovery figures are US figures; no price data for used parts has been entered; no person has followed the upcycling guides; the endpoints have no login or rate limit; one description of a laptop has been run through the real AI, which is not an accuracy test.

### API keys for team members

The keys in `backend/.env` are kept in the repository only in encrypted form, in `backend/secrets/env.enc.json`. To get a working `.env`:

1. Get the file `kitar3d-team.key` from the team lead through a private channel, and put it in `backend/`.
2. Run `node scripts/secrets.mjs decrypt` inside `backend/`.

After changing `.env`, run `node scripts/secrets.mjs encrypt` and commit the new `env.enc.json`. Encrypting needs only the public key, which is in the repository.

The file is encrypted with ML-KEM-1024 (the post-quantum standard FIPS 203) and AES-256-GCM. `kitar3d-team.key` must never be committed or posted in a public place: anyone who has it can read the keys.
