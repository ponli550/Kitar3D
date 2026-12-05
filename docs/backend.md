# Backend as built

A Node service with no dependencies, in `backend/`. Needs Node 24.7 or later (the key script uses Node's built-in ML-KEM).

```
cd backend
node scripts/secrets.mjs decrypt   # needs kitar3d-team.key, see "Keys" below
npm start                          # http://localhost:8787
npm test
```

## Pipeline

```
photo / text
   -> POST /api/analyze        vision model names the item          -> item
   -> match a model file       by category or alias                 -> parts, joints, faults
   -> POST /api/aspect/<name>  AI picks fault ids only
                               code builds steps, links, numbers    -> suggestion
   -> rules                    approve / rewrite / ask / deny       -> checked suggestion + rule log
   -> patched model + mood     what the 3D view and mascot draw
   -> POST /api/feedback       "not worked" hands over to the next path
```

Path order: repair, sell, upcycle, recycle, end of life. `upcycle` is a placeholder.

The AI is asked for two small things: what the item is, and which known fault fits. It never writes a step, a link or a number.

## Endpoints

| Endpoint | Input | Output |
|---|---|---|
| `POST /api/analyze` | `image_base64`, `mime`, `text` (any of) | `session_id`, `item`, `model_id`, available paths |
| `POST /api/aspect/:name` | `session_id`, optional `text`, `confirm: {unplugged: true}` | `decision`, `suggestion`, `hook_log`, patched `model`, `face` |
| `POST /api/agent/start` | `photo` (base64 or data URL), `text`, `max_steps` (default and limit 8) | `agent_id`, `status`, `waiting_for`, `question`, `trace`; once done the checked `suggestion`. See [agent-loop.md](agent-loop.md) |
| `POST /api/agent/reply` | `agent_id` and one of `answer`, `photo`, `unplugged: true` | same as start |
| `POST /api/feedback` | `session_id`, `aspect`, `outcome` (`worked`, `not_worked`, `skipped`) | `next_aspect` |
| `GET /api/models/:id` | | parts, joints, faults |
| `GET /api/health` | | whether the real AI and Hi3D are configured |
| `POST /api/hi3d/generate` | `image_base64`, `approve_credits` | the price first; a task id once approved |
| `POST /api/hi3d/split` | `mesh_url` or `mesh_base64`, `approve_credits` | same |
| `GET /api/hi3d/task` | `kind`, `task_id` | state and download link (valid one hour) |
| `GET /api/hi3d/balance` | | credits left |

## Files

| File | Job |
|---|---|
| `src/server.js` | HTTP only |
| `src/pipeline.js` | The pipeline without HTTP; tests call this |
| `src/llm.js` | ILMU client; a keyword stand-in answers when no key is set |
| `src/contracts.js` | Shapes of `item` and `suggestion` |
| `src/hooks.js` | The rules |
| `src/aspects/` | One function per path |
| `src/numbers.js`, `src/links.js` | Numbers from the sourced table; links from fixed templates |
| `src/hi3d.js` | Hi3D API client |
| `data/library/standing-fan.parts.json` | The fan: 13 parts, 11 joints, 6 faults |
| `data/factors.json` | Sourced figures for burning, recycling, landfill |

## Rules

Every suggestion passes all nine. Each writes a line to `hook_log`.

| Rule | Effect |
|---|---|
| Known faults only | Fault ids not in the model file are removed |
| No high-voltage teardown | Deny; hand over to recycle |
| Confident item | Confidence under 0.6: ask, show no steps |
| Unplug first | Steps withheld until the user confirms the plug is out |
| Template links only | Links the AI wrote, and links in its text, are removed |
| Sourced numbers only | Numbers without a source, and prices in the AI's text, are removed |
| Allowed model changes only | The AI may change `status`, `highlight` and a joint's `value` within limits |
| No burning flame-retardant plastic | Such parts are taken out of the burning route |
| Repair worth it | The 50% rule in `src/worth.js` (repair cost over the price of a new unit, upper part cost). DIY-safe part under 50%: approve. Not DIY-safe and part + labour under 50%: teardown steps removed, job card added. Otherwise: deny, hand over to `upcycle`. A missing price gives `cannot_decide` naming the figure, never a guess. The working and sources are in `suggestion.worth`, also returned as top-level `worth` with a `headline` sentence the page can show as it is; the ratio is in `numbers`. When not worth fixing, top-level `handover` names `upcycle` and the session. The fan's `labour_rm` is empty until someone gets a quote from a kedai elektrik; fill in `labour_rm` and `labour_source` (shop name and date) and the shop tier starts working |

## Keys

`backend/.env` holds the ILMU and Hi3D keys. It is in the repository only in encrypted form (`backend/secrets/env.enc.json`, ML-KEM-1024 with AES-256-GCM).

- To decrypt: get `kitar3d-team.key` from the team lead through a private channel, put it in `backend/`, run `node scripts/secrets.mjs decrypt`.
- After changing `.env`: run `node scripts/secrets.mjs encrypt` and commit the result.
- Never commit or post `kitar3d-team.key`. If it leaks, the ILMU and Hi3D keys must be replaced.

## What is proven and what is not

Proven:

- 22 tests pass. They include a run of the real ILMU client against a local stand-in that returns bad output (an invented fault, a price, a link, a forbidden model change); all of it is contained.
- Against the real ILMU service: five photos. A standing fan and a pedestal fan matched the fan model, with the brand read correctly on one. A ceiling fan and a kettle correctly matched nothing. A hum-but-no-spin symptom led to the capacitor fault.
- Real Hi3D sign-in and balance read.

Not proven:

- Accuracy. Five photos show the path works, nothing more.
- Any real Hi3D generation or split. The API account has 0 credits.
- The repair steps, including discharging the capacitor, were written by the team. A repair technician must check them.
- Part masses and most part prices are estimates.

Known weaknesses:

- The endpoints have no login or rate limit.
- Sessions are kept in memory and are lost on restart.
- The AI's follow-up questions reach the user with only links removed.

## Written-off devices (added 5-6 Dec)

A device file with `kind: "total_loss"` is one that is not worth repairing. Repair is refused for it. The paths are `sell_parts`, `upcycle` and `recycle` (licensed recovery, the last recommended step). `end_of_life` is a what-if simulation: it is marked `simulation_only: true` and `recommended: false`, and no path hands over to it.

| File | What it does |
|---|---|
| `src/simulate.js` | The one calculator: where each part goes under an option, mass kept in use, recovery credit, the burning what-if, hazard flags |
| `src/aspects/total-loss.js` | The four answers for a written-off device, and `assess()`, which puts both options side by side |
| `src/fleet.js` | `POST /api/fleet`: an asset list (JSON items or CSV text, Malay or English headers) to totals. Rows that match no device are listed, never guessed |
| `data/library/*.parts.json` | Laptop, desktop PC, smartphone, inkjet printer, microwave oven. Each mass carries its source; a part whose mass is not in the source has `mass_kg: null` |
| `data/upcycle.json` | Upcycling recipes, written by the team. `opens` lists parts a recipe takes apart |
| `data/factors.json` | Factors per material, the grid factor, dioxin figures, and the quoted paragraphs of the Treasury procedure AM 2.7 |

`POST /api/analyze` accepts `org_type` (`household`, `government`, `school`, `company`, `ngo`). For `government` and `school`, `sell_parts` shows no marketplace links and quotes AM 2.7 instead.

Rules added in `src/hooks.js`:

- Nothing may recommend or hand over to burning or landfill.
- A part marked `do_not_open` (battery pack, charger, power supply) is never opened; a recipe that opens one is removed.
- A storage drive is held back from sale and upcycling until the request carries `confirm.data_wiped: true`.
- A high-voltage device gets no steps, no recipes and no part sale on any path.

How missing data is handled: a material with no published factor gives `null`, and its mass is reported under "not counted". When kept parts have no mass, recovery figures carry `upper_bound: true`. No price is entered without a checked source, so every `resale_rm` is `null` today.

Not proven: the device masses are from products made between 2005 and 2016; the recovery credits are US figures; no person has followed the upcycling guides; a photo of a laptop has not been run through the vision model (one text description has).
