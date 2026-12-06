# Architecture

How Kitar3D is put together as it runs on 6 Dec 2026. For what each backend file and endpoint does in detail, see [backend.md](backend.md).

## The parts

```
 Browser (laptop)
 ┌──────────────────────────────────────────────┐
 │ web/  React 19 + Vite + TypeScript           │
 │ App.tsx holds all state and all fetching     │
 │ pages take props only; three.js shows models │
 │ localStorage: work in progress, token price  │
 └───────────────┬──────────────────────────────┘
                 │ /api/*        cookie k3d_sid
 ┌───────────────▼──────────────────────────────┐
 │ deploy/  Cloudflare Worker "kitar3d"         │
 │  static files  <- web/dist                   │
 │  /api/*        -> one Durable Object         │
 │                   runs backend/src/server.js │
 └───────────────┬──────────────────────────────┘
                 │
 ┌───────────────▼──────────────────────────────┐
 │ backend/  Node 24.7+, ES modules, no         │
 │ dependencies. The AI proposes, code decides. │
 │ data/: catalogue, device files, factors,     │
 │        the Hi3D credit record                │
 └──────┬───────────────────────┬───────────────┘
        │                       │
 ┌──────▼─────────┐     ┌───────▼────────────────┐
 │ ILMU           │     │ Hi3D                   │
 │ photos, text   │     │ 3D model from a picture│
 └────────────────┘     └────────────────────────┘
```

| Folder | What it is |
|---|---|
| `web/` | The interface and its Storybook |
| `backend/` | The server, the rules, the data and the tests |
| `deploy/` | The Worker that publishes both |
| `docs/`, `evidence/` | Documents and the source articles behind the figures |

## Web

- React 19, Vite and TypeScript. No router library and no state library.
- `src/App.tsx` is the only file that calls the backend (through `src/api.ts`) and the only one that holds state. Pages in `src/pages/` and components in `src/components/` receive props, which is what lets every state be a Storybook story.
- `src/three/` draws 3D: `stage.ts` sets up the scene and `shapes.ts` builds simple shapes for designs that have no generated model. Generated models are GLB files loaded by `ModelViewer`.
- Work in progress is written to `localStorage` under `kitar3d.work`, so a refresh returns to the same step and resumes a running Hi3D job. "Start over" clears it, except that a Hi3D job already started keeps being checked and can reappear in the next design (a known bug). The ILMU token price the user types is kept under `kitar3d.ilmu-token-price`.
- There is no sign-in to Kitar3D itself.

## Backend

One HTTP server (`src/server.js`, port 8787 locally) with no framework and no packages.

| Area | Files |
|---|---|
| Repair path: diagnosis conversation and verdict | `agent.js`, `pipeline.js`, `worth.js` |
| Rules every AI answer passes through | `hooks.js`, `contracts.js`, `links.js` |
| Upcycle path: design, check, stability, review, picture | `upcycle.js`, `design.js`, `design-check.js`, `stability.js`, `design-review.js`, `concept.js`, `image.js` |
| Items without a parts file | `catalogue.js`, `ideas.js` |
| Several photos joined into one idea, the improver, and making a chosen idea as a picture then a 3D model (`/api/combine`, `/api/combine/improve`, `/api/combine/picture`, `/api/ideas/picture`, `/api/combine/model`) | `combine.js`, `improve.js`, `ideas.js`, `hi3d-mcp.js` |
| One answer per question about a device (`/api/analyze`, `/api/aspect/*`) | `pipeline.js`, `aspects/index.js`, `aspects/repair.js`, `aspects/total-loss.js` |
| Written-off equipment lists | `fleet.js`, `simulate.js` |
| AI and 3D services | `llm.js`, `hi3d.js`, `hi3d-mcp.js` |
| Data loading | `library.js` |

State lives in `Map` objects in memory: diagnosis runs, analyses, upcycle sessions, concepts, the ILMU call count, and Hi3D connections.

## Deployment

`deploy/src/worker.js` serves `web/dist` as static files and sends every `/api/*` request to one instance of the Durable Object class `Backend`, named `main`. That object imports `backend/src/server.js` and calls its request handler directly, so the code that runs in production is the code that runs with `npm start`.

- The backend reads its data with `node:fs`. On Workers there is no disk, so `gen-data.mjs` packs `backend/data/` into `src/data.gen.js` at build time and `fs-shim.js` answers the reads from it.
- After each POST and each `/api/hi3d/connect*` request, changed entries in the in-memory maps are saved to the object's storage, so a session survives the object being put to sleep and a redeploy. Token refreshes on GET `/api/hi3d/balance` and `/api/hi3d/task` are not saved, an entry too large for storage stays in memory only, and nothing is ever deleted from storage.
- New feedback and usage lines are kept in memory only on the Worker; they are lost when the object restarts.
- Deploy: `cd web && pnpm build && cd ../deploy && npx wrangler deploy`. Everything in `web/public/` is published.

## How a request flows

```
photo or sentence
   -> ILMU names the item            -> code matches it to a device file or the catalogue
   -> ILMU asks about the fault      -> code keeps only faults in the device file
   -> code applies the 50% rule
        worth fixing     -> repair steps
        not worth fixing -> parts split into recover and reuse
                         -> ILMU writes a design -> code checks it
                         -> Hi3D makes a 3D model from a photo or the design drawing
```

## Keys and accounts

| Secret | Where it lives | Note |
|---|---|---|
| ILMU API key | Worker secret; `backend/.env` locally | The public site has no sign-in, so anyone with the address can use this quota |
| Hi3D, project keys | Not on the Worker | Each user signs in to their own Hi3D account and pays from their own credits |
| Hi3D, users' tokens | Durable Object storage, unencrypted, keyed by the `k3d_sid` cookie | No server-side expiry |
| `backend/secrets/env.enc.json` | Committed, encrypted | Safe only while `backend/kitar3d-team.key` stays private |

`backend/.env`, `backend/kitar3d-team.key` and `deploy/.dev.vars` are ignored by git and must stay so.

## Known limits

| Limit | Effect |
|---|---|
| One Durable Object serves everyone | Fine for a demo; all users share one instance and it would be the bottleneck under load |
| No sign-in | Only the Hi3D link uses the `k3d_sid` cookie. Other work is keyed by random ids the browser keeps; anyone holding an id can read that work |
| Laptop only | Below 900 px the visitor is shown a notice to use a laptop. A sweep on 6 Dec found sideways overflow at 375 px on the Settings page and the unknown-item card |
| ILMU cost is counted for the whole server | It is not split per item or per user |
| Nothing is evicted | Runs, analyses and upcycle sessions, each with its photo, stay in memory and storage. Under real traffic the one instance would run out of memory |
| Open API | Every `/api` response allows any origin and there is no rate limit, so any website can spend the ILMU quota |
| Body size | The Worker reads the whole request before the backend's 12 MB limit applies |
