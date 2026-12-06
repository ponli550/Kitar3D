# Kitar3D on Cloudflare Workers

Live at https://kitar3d.nazrijz336.workers.dev

One Worker serves the built web app as static files and answers `/api`. The `/api` calls all go to a single
Durable Object that runs the same code as `backend/` (`npm start`), unchanged:

- `src/worker.js` hands each request to the backend's own request handler, so there is one route table.
- `src/fs-shim.js` stands in for `node:fs`. The files in `backend/data/` are packed into `src/data.gen.js` at build
  time by `gen-data.mjs`, because a Worker has no project folder on disk.
- Conversations (diagnosis, upcycle, concept) are written to the Durable Object's storage after every POST and
  loaded again when it wakes, so a pause or a restart does not lose them.

## Deploy

```sh
cd web && pnpm build
cd ../deploy && npx wrangler deploy
```

The ILMU settings are Worker secrets (`ILMU_API_KEY`, `ILMU_BASE_URL`, `ILMU_VISION_MODEL`, `ILMU_TEXT_MODEL`),
set once with `npx wrangler secret bulk`. For `npx wrangler dev`, put the same names in `deploy/.dev.vars`
(git-ignored).

## What is different from the laptop server

- The Hi3D keys are not set here, so "Make it 3D" is off on the public site. The page has no sign-in, and a public
  button that spends credits is not safe.
- New feedback and usage lines are kept in memory only. The usage record shipped in `backend/data/` is still shown.
- There is no sign-in and no request limit: anyone with the link uses the team's ILMU quota.
