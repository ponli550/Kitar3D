# Agent loop: design

Status: design only. Nothing here is built. Owners: Neoh and Celine.

**On hold since the change of direction on 5 Dec.** This design was written for the household repair path (finding a fault in a fan). The written-off device path that is now the pitch uses no AI beyond naming the device, so this loop is not needed for the demo. It is kept as the design for the repair path, should that return.

This replaces the three-role, fourteen-tool outline in `plan.txt` ("AGENTIC AI UPGRADE") with a smaller version that fits the time left and reuses the backend that exists. Read [backend.md](backend.md) first.

## What exists and what is missing

| The plan wants | The backend has | Gap |
|---|---|---|
| Agent loop: plan, call a tool, read, decide | Two fixed AI calls | Missing |
| Trace of each step | A rule log per response | Half |
| `ask_user`, `request_photo`, `verify_part` | Questions are returned; no verify-photo step | Missing |
| Unplug lock, high-voltage refusal | Built and tested | Done |
| Numbers and links from code only | Built and tested | Done |
| Hand off after two failed verifications | Not built | Missing |
| `record_outcome` | Outcomes are saved; not used for ranking | Half |
| At most 8 tool calls, 4 in the pitch | No loop to cap | Missing |

## Model

`ilmu-v3.1`, through the OpenAI-compatible `tools` parameter. Tested once on 5 Dec: it called `lookup_library`, read the result, then called `ask_user`, in 0.5 s and 0.3 s. `ilmu-vision-v1.3` and `ilmu-glm-5.3-flash` called the first tool but then answered in text, and the second was slow (6 s). One conversation is not proof of reliable behaviour.

## The loop

```
POST /api/agent/start  {photo, text, max_steps}
        |
        v
   model picks a tool  <-----------------------+
        |                                      |
   code checks the arguments against the schema|
        |  invalid -> error returned to model -+   (counts as a step)
   code runs the tool                          |
        |                                      |
   rules check the result                      |
        |                                      |
   step appended to the trace -----------------+
        |
        +-- tool needs the user   -> stop, status "waiting_user"
        |                            POST /api/agent/reply {answer | photo | unplugged: true} resumes
        +-- decide_path finished  -> status "done"
        +-- step cap, two failed verifications, or low confidence -> status "handoff"
```

The model chooses the order. Code never does, except to stop the loop.

## Tools

| Tool | Run by | Does |
|---|---|---|
| `identify_appliance` | vision model | Photo to item. Refuses high-voltage categories |
| `lookup_library` | code | Parts and faults for a category, most-reported fault first |
| `ask_user` | pauses the loop | One question, in Malay or English |
| `request_photo` | pauses the loop | Asks for a photo of one named part |
| `verify_part` | vision model | Part photo to `confirmed`, `not_confirmed` or `unclear` |
| `update_twin` | code, through the model-change rule | Sets `status`, `highlight` or a joint `value` |
| `decide_path` | code | Repair cost, burn figures, part routes, links and steps in one result |
| `handoff` | code | A short job card: item, suspects, what was tried |

`decide_path` wraps what the plan lists as five calculator tools. The output is the same; it takes one step instead of five, which is what makes a four-step pitch run possible.

The library-builder role is left out. It needs live Hi3D generation; see [connectors.md](connectors.md).

### One tool list for two uses

Define each tool once as `{name, description, inputSchema, run}`. The loop passes the list to the model, and the MCP server in [connectors.md](connectors.md) serves the same list. Two separate lists will drift apart.

## Trace

Every step appends one entry, and the whole array is returned with each response. The page prints it as it is; it is never scripted.

```json
{
  "n": 3,
  "tool": "verify_part",
  "why": "Confirm the capacitor before recommending a repair",
  "input": { "part": "capacitor" },
  "result": { "verdict": "confirmed", "seen": "top is bulging" },
  "model_change": [{ "target": "link", "name": "capacitor", "field": "status", "value": "faulty" }],
  "rule_decisions": [],
  "ms": 1400
}
```

## Rules enforced in code

- An unknown tool or invalid arguments returns an error to the model and counts as a step.
- `decide_path` returns no teardown steps until `unplugged: true` has been sent.
- When item confidence is under 0.6, only `ask_user`, `request_photo` and `handoff` are allowed.
- The second `not_confirmed` from `verify_part` forces `handoff`. This is a counter in code, not a line in the prompt.
- The nine existing rules run on the output of `decide_path` unchanged.
- `max_steps` defaults to 8. The pitch sends 4. Reaching the cap ends in `handoff`, never in a hang.
- If the loop fails, or the model returns no tool call twice, the backend falls back to the existing two-call path and marks the trace `mode: "single_call"`. The page shows this. A fixed sequence is not an agent loop and must not be presented as one.

## Outcome ranking

`POST /api/feedback` already saves outcomes. Add: `lookup_library` counts saved outcomes per fault for the category and returns the most frequent first. Seed it with the common faults from the repair-cafe volunteer.

## Pitch run (4 steps)

```
1  identify_appliance   fan photo                 -> standing fan
2  ask_user             "Push the blade. Does it start?"   (a judge answers)
3  verify_part          capacitor photo           -> top bulging, confirmed
4  decide_path                                    -> repair vs burn, part routes, links
```

For this to fit in four steps, `identify_appliance` returns the library entry with its result. If that reads as hiding a step, make `lookup_library` its own step and set the pitch cap to 5.

## Build order

| # | Piece | Estimate |
|---|---|---|
| 1 | Loop, trace, step cap, the four code tools | 2 h |
| 2 | Pause and resume; `ask_user`, `request_photo` | 1 h |
| 3 | `verify_part` and the two-failure hand-off | 1 h |
| 4 | Outcome ranking | 0.5 h |
| 5 | Tests with a stand-in model, and one real run | 1 h |

The estimates are guesses. If time runs short, drop 4, then 3. Do not drop 1.

Test the loop the way `backend/test/ilmu.test.js` tests the AI client: a local stand-in server returns scripted tool calls, including bad ones.

## Open points

- `verify_part` needs a photo of a real capacitor from an opened fan. Until someone opens the fan, it can only be shown with a stock photo, and the demo must say so.
- Build the page against the existing two-call backend first, then switch it to the loop. A working demo then exists even if the loop is late.
