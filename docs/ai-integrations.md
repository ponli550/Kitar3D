# AI integrations

Which AI services Kitar3D calls, for what, and what stops each one from deciding alone. The rules themselves are in [methods.md](methods.md); the Hi3D steps that worked are in [hi3d-recipe.md](hi3d-recipe.md).

## At a glance

| Job | Service and model | Who decides the outcome |
|---|---|---|
| Name the item from a photo or a sentence | ILMU `ilmu-vision-v1.3` | Code: matches the name to a device file or the catalogue; below 0.6 confidence it asks |
| Ask about the fault and name a likely fault | ILMU `ilmu-v3.1` | Code: only faults in the device file are kept |
| Read a photo of a part | ILMU `ilmu-vision-v1.3` | The AI: its verdict is used. Code only limits it to confirmed, not confirmed or unclear, and a confirmed verdict marks the part faulty |
| Fix or replace | None | Code: the 50% rule |
| Write an upcycle design | ILMU `ilmu-v3.1` | Code: the design check |
| Whether a free-standing design stands up | None | Code: statics from the layout and the part masses (`stability.js`); a design that falls is sent back once |
| Review an upcycle design (useful, what was asked for, sizes, buildable; stability only when code could not compute it) | ILMU `ilmu-v3.1`, a second call at temperature 0 that scores 1 to 5 and names problems | Code: reads the scores and sends the design back once when one is 2 or under; the redraft must pass the design check again. The review is shown as an opinion and cannot change the design check |
| Suggest ideas for an item with no parts file | ILMU `ilmu-v3.1` | Code: idea rules; hazardous items are refused before the AI is asked |
| Join several items into one idea (2 to 6 photos) | ILMU `ilmu-vision-v1.3` names each photo, `ilmu-v3.1` invents | Code: refuses high-voltage and battery devices, leaves out what the AI could not name, and drops any idea that takes a piece off an item, opens, powers, heats or feeds |
| Improve a set of ideas, when the user asks | ILMU `ilmu-v3.1`, a second call that criticises and rewrites | Code: the rewritten ideas pass the same rules or are dropped |
| Draw a concept picture | Only for an idea the user chooses to make ("Make this one", on single-item ideas and combined ideas), on the user's own Hi3D account (Nano-Banana 2). The other pictures on the site were made during development through the Hi3D connector | Code builds the prompt from the checked idea; the user approves the price |
| Make a 3D model | Hi3D v3.0, quality, textured, GLB | The user: sees the price and approves it |
| Figures (kg, kWh, RM) | None | Code: from the sourced table, or typed by the user |

No model was trained or fine-tuned.

## ILMU

`backend/src/llm.js`. ILMU speaks the OpenAI chat format.

| Setting | Value |
|---|---|
| Address | `ILMU_BASE_URL`, default `https://api.ilmu.ai/v1` |
| Models | `ILMU_VISION_MODEL` (default `ilmu-vision-v1.3`), `ILMU_TEXT_MODEL` (default `ilmu-v3.1`) |
| Temperature | 0, except the upcycle designer (0.4) and ideas (0.8) |
| Output | JSON mode, except the diagnosis conversation, which uses tool calls; a code fence around the JSON is tolerated |
| Time limit | 30 seconds a call |
| Key | `ILMU_API_KEY`. With no key set, a built-in stand-in answers, so tests run offline |

### How it is used

- **Identification.** The model names the item in its own words first and only then says whether that is one of the listed devices. Asking for the name first stops it filing an unlisted item, such as a kettle, under the nearest listed one.
- **Diagnosis conversation** (`agent.js`). One turn at a time, the text model either calls a tool or answers. The tools are `identify_appliance`, `ask_user`, `check_part_photo`, `report_fault` and `handoff`. Each step is written to a trace that the page shows.
- **Upcycle design** (`upcycle.js`, `design.js`). The model writes a design as JSON in one format (`kitar3d.design/1`). When the check rejects it, the reasons go back and the model revises.
- **Ideas** (`ideas.js`). For an item without a parts file, the model proposes ideas and add-ons from a fixed list.

### Recording use

Every call is counted, with the tokens ILMU reported, and shown on the Settings page (`GET /api/llm/usage`). Kitar3D has no sourced price per token, so none is built in: the user types the prices on the Settings page and the cost in ringgit is worked out from them. The count is for the whole server, not per item.

## Hi3D

Two ways in, both in the backend.

| Path | File | Whose credits |
|---|---|---|
| The user's own account | `hi3d-mcp.js` | The user's. This is what the live site uses |
| A server API key | `hi3d.js` | The project's. Not set on the public site, on purpose |

### The user's own account

The user signs in at Hi3D (OAuth with PKCE; the site registers itself with Hi3D on first use). The server keeps the token against a browser cookie and talks to Hi3D's MCP server at `https://agent.hi3d.ai/mcp` for that user. The browser cannot call that server directly, so every call goes through the backend.

```
upload the picture -> ask for a quote -> show the price
   -> the user repeats the quoted credits -> create the job -> poll until done -> GLB
```

Nothing is created until the request carries the same number of credits as the quote. The Settings page lists the user's past jobs and can open any of them in the viewer.

### What goes to Hi3D

- The picture is either a photo, the concept picture, or the design drawing already on the page.
- The app asks Hi3D to draw a picture only for "Make this one": on a combined idea (`/api/combine/picture`) or on an idea for one item with no parts file (`/api/ideas/picture`, which takes the item's name from the stored session, not from the browser). Both are followed by `/api/combine/model`. Code checks the idea against the rules again, builds the prompt from its text, asks for a quote, and creates the job only when the request carries the quoted price as the approved amount. The 3D model is then made from that picture job, with its own quote and approval. This needs the user's own Hi3D sign-in; without it both routes answer 401. As of 6 Dec 2026 this path is covered by tests against a stand-in Hi3D server whose answers were copied from real ones; it has not been run end to end with real credits.
- The concept pictures already on the site were made during development through the Hi3D connector, from a prompt built by code from the checked design or written by ILMU from it.
- The showcase models on the site are web copies reduced to 150,000 triangles with smaller textures, so they load in a browser. A model a user makes in the app is shown as Hi3D returns it.

### Record of use

Paid jobs are listed in `backend/data/hi3d-usage.jsonl`. Jobs on the server key are written by code; jobs on a user's own account are not, and the ones here were entered by hand: 9 jobs and 241 credits as of 6 Dec 2026 (4 credits a picture, 45 a model). The site shows this list.

## The concept-picture service

`backend/src/image.js` and `concept.js` can also draw a concept picture through any service that accepts the OpenAI Images format, switched on with `IMAGE_MODEL`. The drawn picture is then read by the vision model and code decides whether it matches the design; a mismatch is redrawn once and then withheld. No such service is configured on the live site (`/api/health` reports `image.configured: false`), so the app draws no concept picture there.

## Limits worth knowing

- The questions the AI asks the user, and the text in designs and ideas, pass no code rule for prices or links. Only repair suggestions are checked for numbers and links.

- The AI misnames items with confidence. That is why code, not the AI, makes the match and the decision.
- The ILMU key sits behind a public address with no sign-in, so anyone can spend the quota.
- A Hi3D job takes minutes and costs the user credits; there is no free preview of a model.
- A hand-made upload to Hi3D was rejected once as an invalid input; pictures made by Hi3D itself or taken from the page have worked.
- The identification set (33 cases) has not been rerun since the last day's changes.
