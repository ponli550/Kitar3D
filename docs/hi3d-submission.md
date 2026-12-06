# Hi3D special track: proof of use

Kitar3D ("Snap. Kitar. Jangan buang.") decides what to do with a broken appliance. When a repair is not
worth it, the safe parts are redesigned into something new. Hi3D is the stage that turns that design into
something the owner can see and turn around before cutting anything.

## Where Hi3D sits in the product

```
broken fan ─► diagnosis agent ─► rule in code: not worth fixing
                                        │
            electrical parts ◄──────────┤  (scrap buyer or e-waste centre; never upcycled)
                                        ▼
            safe parts + what the owner has at home
                                        ▼
            upcycle agent writes a design (JSON) ─► checks in code (owned items only, no electrical parts)
                                        ▼
            picture prompt built by code from the checked design
                                        ▼
   Hi3D ►   1. concept picture (text to image)
   Hi3D ►   2. 3D model from that picture (image to 3D, v3.0 quality, texture, PBR, GLB)
                                        ▼
            the model opens in the Kitar3D viewer next to the build steps
```

Hi3D use: AI 3D generation (category 01 of the track).

## What was made

Object: a hanging planter made from the front guard of a standing fan, a plastic jar and string. The
design is the output of our upcycle agent for the demo fan.

| Step | Hi3D tool | Job id | Credits | Output |
|---|---|---|---|---|
| Concept picture | Text to image, Nano-Banana 2 | `c3a0d6e4eb6e4605b236004ca22e8338` | 4 | `web/public/hi3d/planter-concept.png` |
| 3D model | Image to 3D, v3.0 quality, texture and PBR, GLB | `284aa4cacd524f3998f6880df477c647` | 45 | `web/public/hi3d/planter.glb` (copy for the web, 4.7 MB: 150,000 of the 1,988,330 triangles Hi3D made, textures scaled from 8192 px to 2048 and 1024 px; the full 48 MB file is on the model page) |

Model link: https://www.hi3d.ai/3d-model/284aa4cacd524f3998f6880df477c647

The prompt for step 1 was not written by hand. It is built by `backend/src/concept.js` (branch
`upcycle-agents`) from the checked design: the parts, their sizes, the joints, and a fixed list of things
that must not appear (motors, cords, plugs, wiring).

## Usage record

Every paid Hi3D job is written to `backend/data/hi3d-usage.jsonl` and served at `GET /api/hi3d/usage`.
The app shows the running total next to the "Make it 3D" button. Total so far: 6 jobs, 147 credits (the planter, 49; the burned and dumped fan illustrations, 98).

## What is and is not automatic (stated plainly)

- The two jobs above were run through the Hi3D connector on a team member's personal Hi3D account,
  by an AI coding agent, after the team member approved each quoted price.
- The app has its own Hi3D client (`backend/src/hi3d.js`): price first, then the job only when the user
  sends the same price back, then polling, then the viewer. It is built and tested against a stand-in,
  but the API account it uses has 0 credits, so it has not run a paid job itself.
- The 3D model is a visual model made from one picture. It is not a measured or printable part.

## In the app

- Landing page, section "Made with Hi3D": the picture and the 3D model side by side, with job ids.
- Upcycle studio, after a design is accepted: "Make it 3D" (price, balance, spend button, viewer).
- Storybook: `components/Hi3dShowcase`, `components/ModelViewer`, `components/Make3DPanel`.

## Proof files

- `docs/hi3d-proof/showcase-picture-and-model.png`: the picture and the 3D model side by side in the app, with both job ids and credits.
- `docs/hi3d-proof/concept-picture.png`: the Hi3D concept picture (job `c3a0d6e4eb6e4605b236004ca22e8338`).
- `docs/hi3d-proof/hi3d-model-cover.webp`: the cover image Hi3D rendered for the 3D model (job `284aa4cacd524f3998f6880df477c647`).
- `web/public/hi3d/planter.glb`: the model file the app loads.

## How Kitar3D keeps Hi3D and AI use efficient

Kitar3D does not hand the user a blank Hi3D prompt. It leads them through a fixed order that spends the
least for a usable model:

- A 4-point picture comes before the 45-point 3D model, so a bad idea is caught at the cheap step.
- The picture prompt is built by code from a design that already passed the safety check, so no credits
  go to an object that cannot be built.
- The price is shown before every job and nothing is sent until the user approves that exact number.
- The quality tier is a choice with its cost shown (10, 30 or 130 points for geometry); texture can be
  left out to save 15 points.
- Every paid job is written to a usage record with its job id and credits.
- The AI (ILMU) is asked only for small typed answers. Steps, prices, links and numbers come from code.

The full step list is in `docs/hi3d-recipe.md`.
