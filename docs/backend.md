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

Path order: repair, sell, upcycle, recycle, end of life. For a household item, `upcycle` splits the parts and points to the upcycle agent (see "Upcycle agent" below).

The AI is asked for two small things: what the item is, and which known fault fits. It never writes a step, a link or a number.

## Endpoints

| Endpoint | Input | Output |
|---|---|---|
| `POST /api/analyze` | `image_base64`, `mime`, `text` (any of) | `session_id`, `item`, `model_id`, available paths |
| `POST /api/aspect/:name` | `session_id`, optional `text`, `confirm: {unplugged: true}`, `inventory` | `decision`, `suggestion`, `hook_log`, patched `model`, `face` |
| `POST /api/design/check` | `session_id` or `model_id`, `design`, `inventory` | `ok`, `reasons` (rule, item, reason), `log` |
| `POST /api/feedback` | `session_id`, `aspect`, `outcome` (`worked`, `not_worked`, `skipped`) | `next_aspect` |
| `GET /api/models/:id` | | parts, joints, faults |
| `GET /api/health` | | whether the real AI and Hi3D are configured |
| `POST /api/hi3d/generate` | `image_base64`, `approve_credits` | the price first; a task id once approved |
| `POST /api/hi3d/split` | `mesh_url` or `mesh_base64`, `approve_credits` | same |
| `GET /api/hi3d/task` | `kind`, `task_id` | state and download link (valid one hour) |
| `GET /api/hi3d/balance` | | credits left |
| `GET /api/upcycle/inventory` | | default materials and tools to tick |
| `POST /api/upcycle/start` | `session_id` or `model_id`, `inventory: {materials, tools}`, optional `preferences: {place, holds, notes}`, `org_type` | `upcycle_id`, `status`, `questions` or `design`, `recovery`, `trace` |
| `POST /api/upcycle/reply` | `upcycle_id`, `answers` (one string per question) | same, with the design |
| `POST /api/upcycle/revise` | `upcycle_id`, `request` (the change in the user's words) | same, `changed`, the new revision |
| `GET /api/upcycle/:id` | | the latest answer plus every revision in `history` |

## Files

| File | Job |
|---|---|
| `src/server.js` | HTTP only |
| `src/pipeline.js` | The pipeline without HTTP; tests call this |
| `src/llm.js` | ILMU client; a keyword stand-in answers when no key is set |
| `src/contracts.js` | Shapes of `item` and `suggestion` |
| `src/hooks.js` | The rules |
| `src/design-check.js` | `checkDesign()`: the upcycle design check (owned items, no electrical parts, no opening do-not-open parts) |
| `src/aspects/` | One function per path |
| `src/numbers.js`, `src/links.js` | Numbers from the sourced table; links from fixed templates |
| `src/hi3d.js` | Hi3D API client |
| `src/upcycle.js` | The upcycle agent: start, reply, revise, trace |
| `src/design.js` | Design JSON shape, `validateDesign`, the electrical/safe part split |
| `src/design-mock.js` | Offline designer: three fixed designs, used with no key and as the fallback |
| `data/inventory.json` | Default materials and tools |
| `data/library/standing-fan.parts.json` | The fan: 13 parts, 11 joints, 6 faults; `electrical` and estimated `size_cm` per part |
| `data/factors.json` | Sourced figures for burning, recycling, landfill |

## Rules

Every suggestion passes all of them. Each writes a line to `hook_log`.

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
| Checked design only | A suggestion's `design` must pass `checkDesign()`; if not, deny, the design is removed and the reasons are returned in `design_check` |
| Repair worth it | A fault marked not worth repairing is denied and handed over |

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

## Upcycle agent (added 6 Dec, issue #5)

Agent 2 of the two-agent direction in `plan.txt`. For an item not worth repairing it turns the safe parts, plus what the user already owns, into a design JSON, and revises it on request.

```
POST /api/upcycle/start   split_parts      code: electrical parts -> recovery, safe parts -> the agent
                          list_inventory   code: the user's materials and tools (hands always)
                          ask_user         agent: at most 2 questions in total, only if place or use is unknown
POST /api/upcycle/reply   propose_design   agent writes the design; validateDesign checks it
                                           rejected -> errors go back to the agent, up to 3 tries
                                           3 rejections -> offline design, marked "template_fallback"
POST /api/upcycle/revise  revise_design    agent writes revision n+1 with "changes", checked the same way,
                                           or answers "unchanged" with the reason (e.g. a lamp)
```

Every step is in `trace` (`tool`, `by`: code / ilmu / mock / user, `ok`, `errors`, `ms`). It is the real log of the run.

Electrical parts never enter a design. A part is electrical when its model file says `"electrical": true`; files without the flag fall back to its name, route and material. Parts marked `do_not_open` or `data_bearing` are kept out too. Where they go is set by code: for a household a copper motor goes to a scrap buyer, everything else electrical to a registered e-waste centre or licensed recovery; for government and schools, everything goes to licensed recovery. A high-voltage device answers `not_offered`.

### Design JSON (`kitar3d.design/1`)

The agent writes only these fields; anything else it sends is dropped.

| Field | Content |
|---|---|
| `title`, `what_it_is` | What the item is |
| `use` | `place` (desk, shelf, wall, hanging, floor, outdoor) and what it `holds` |
| `size_cm` | `{w, h, d}` of the finished item |
| `pieces` | `{id, source: device_part or material, ref, role, qty, size_cm?}`: the parts, built from parts like every Kitar3D object |
| `joints` | `{id, a, b, fastener, tool}`: which two pieces are held together and how |
| `tools` | Tools the design uses |
| `steps` | `{n, text, pieces, tool, warning}` |
| `changes` | On a revision: what changed |

Code adds `schema`, `id` (`<upcycle_id>:r<n>`), `revision`, `based_on`, `model_id`, `source` (ilmu, mock, template_fallback), `recovery`, `leftover` (safe parts the design did not use, with their route) and a caption.

`validateDesign` rejects a design when: a field is missing or the wrong shape; a device part is electrical or not a safe part of this device; a material or tool is not in the user's inventory; a joint or step names a piece that does not exist, or a step uses a tool the design does not list; a piece is never used in a step; steps are not numbered 1..n (2 to 12 steps); or the text needs wiring or mains power (lamps, bulbs, LEDs, plugs).

Not done here: whether a tool is used safely (soldering iron only to melt holes, with a ventilation warning; hot glue with a burn warning) is the design check, issue #6. The 2D concept image (issue #7) and Hi3D (issue #8) read this JSON; they are not built.

Not proven: no design has been written by the real ILMU model. The stand-in test proves the reject-and-retry loop on the live code path, not that the model designs well. The offline designer knows three designs (hanging planter, desk organiser, wall memo board) and a few revision words in English and Malay. Part sizes are estimates. Upcycle sessions live in memory like the others.
## Design check (issue #6, 6 Dec)

An upcycle design is checked by code, not by the AI, before any image or 3D model is made from it. `checkDesign(design, { model, inventory })` in `src/design-check.js` rejects a design that:

| Rule | Rejected when |
|---|---|
| `owned_items_only` | a material or tool is not in the user's inventory (`hands` needs no listing), or a part is not a part of the device |
| `no_electrical_parts` | it uses a part with `electrical: true` (fan: motor, capacitor, thermal fuse, switch panel, power cord) |
| `no_opening_sealed_parts` | it opens a part marked `do_not_open`. Using such a part whole is allowed |
| `valid_design` | `parts`, `materials`, `tools` or `steps` is missing, or no device part is used |

Every failure is returned at once, each with the rule, the item and a sentence the agent can act on. Items are checked both in the design's lists and inside each step, so a tool slipped into a step is caught. Names are compared without case, spaces, `_` or `-`.

The same check runs as the `checkedDesignOnly` hook on any suggestion with a `design`, and as `POST /api/design/check`. Code that makes an image or a Hi3D model calls `assertDesignOk()`, which throws a 422 with the reasons.

The design fields read here (`title`, `parts`, `materials`, `tools`, `opens`, `steps[].parts/materials/tools/opens`) are provisional until the full design schema of issue #5. A part in another device file without an `electrical` flag counts as electrical when its route is `hazardous` or its name looks electrical (motor, board, cable, battery, drive ...); this errs towards rejecting.

Not covered: the plan's third check, unsafe tool use (soldering iron only to melt holes, with a ventilation warning; hot glue with a burn warning). Issue #6 replaced it with the do-not-open rule.
