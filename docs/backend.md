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
