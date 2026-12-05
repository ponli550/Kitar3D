# Connectors: design

Status: design only. Nothing here is built, and the Hi3D sign-in has not been tested.

Two separate things:

```
Kitar3D as a client                      Kitar3D as a server
(a user's own Hi3D account)              (other AI tools use Kitar3D)

user signs in at hi3d.ai                 an AI agent or coding tool
  -> token kept per user                   -> POST /mcp
  -> Kitar3D calls Hi3D as that user       -> identify, lookup_library,
     quote -> approve -> generate             decide_path, ...
```

## Hi3D has two credit pools

Checked on 5 Dec 2026.

| Route | Sign-in | Paid from | Balance seen |
|---|---|---|---|
| Hi3D API (`api.hitem3d.ai`) | Access Key and Secret Key | API credits | 0 |
| Hi3D MCP in the API docs (`mcp.hitem3d.ai/mcp`) | The same keys | The same API credits | 0 |
| Hi3D personal-points MCP (`agent.hi3d.ai/mcp`) | The user logs in at hi3d.ai | That user's personal points | has points (team lead's account) |

The backend's Hi3D client (`backend/src/hi3d.js`) uses the first route and so cannot generate anything until API credits are added. The third route is the only one with points today.

## 1. Hi3D connector: users bring their own account

The personal-points server publishes a standard sign-in description: open app registration, a login page, PKCE, refresh tokens, no client secret. Its permissions are `account:read`, `generation:create` and `task:read`.

Flow:

1. The user clicks "Connect Hi3D" and is sent to the hi3d.ai login page.
2. Hi3D sends the browser back to Kitar3D with a code.
3. The backend exchanges the code for a token and keeps it in the server-side session. The browser never holds it.
4. The backend calls the Hi3D server as that user: read the balance, get a quote, and, after the user approves the price, create the job and poll it for the model file.

Why this route:

- Users spend their own points. The team's keys are not exposed, and no team spending cap is needed.
- The approve-before-spend step stays, and now protects the user's own points.
- The feature works while the API account has no credits.

Risks:

| Risk | Note |
|---|---|
| The sign-in has never been run by us | The description says it should work. Only a real sign-in proves it |
| The return address | Registration may not accept `localhost` |
| Judges without a Hi3D account | They cannot try it; a team account must be signed in for the demo |
| Tokens in memory | A restart signs everyone out |

First step: a 30-minute test. Register the app, sign in with a team account, read the balance through our own code. If it fails, Hi3D is used only to pre-make parts before the demo.

## 2. Kitar3D as an MCP server

An earlier team project runs an MCP server written by hand with no library. Its protocol core is about 35 lines. The same approach fits this backend.

What to copy:

| Piece | How |
|---|---|
| Transport | One route, `POST /mcp`, plain JSON answers, no session |
| Methods | `initialize`, `ping`, `tools/list`, `tools/call` |
| Tools | The shared tool list from [agent-loop.md](agent-loop.md) |
| Sign-in | A Bearer token per member; the server stores only the SHA-256 of a random code |
| Lockout | Several wrong tokens from one address block it for some minutes |
| Text from other people | Wrapped and labelled as data, never as instructions |

What not to copy:

- That project's "preview, then confirm" step is not tied to an earlier preview, so a first call with `confirm=true` writes at once. Kitar3D's version, where the caller must repeat the exact price, is stronger. Keep it.
- It does not check tool arguments against their schemas. Kitar3D should, in one place, for both the loop and the MCP server.
- Its storage is specific to its hosting platform. Kitar3D needs a file or `node:sqlite`.

Why build it: the tools already exist as functions, so the cost is about an hour, and "any AI agent can call Kitar3D" can be shown live from a terminal.

## Order

1. Page and 3D fan view. The demo needs them and they have no owner.
2. Agent loop.
3. Kitar3D MCP server.
4. Hi3D connector, after the sign-in test.

The demo works without items 3 and 4.
