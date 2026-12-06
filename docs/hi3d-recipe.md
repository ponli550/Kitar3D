# Hi3D recipe: from a checked design to a 3D model in the app

This records the exact steps used on 6 December 2026 to make the hanging planter model shown on the
landing page. The same steps are the recipe Kitar3D will run for any accepted upcycle design.

The rule from the rest of Kitar3D holds here: **the AI picks and fills a fixed recipe; code makes every
Hi3D call; a person approves every spend.** The AI never sends a Hi3D request, a price or a link itself.

## What was done, in order

| # | Step | Who did it | Tool or file | Cost | Result |
|---|---|---|---|---|---|
| 1 | Read the balance | code | Hi3D connector `get_balance` | free | 1,160 points |
| 2 | Build the picture prompt from the checked design | code | `backend/src/concept.js` (branch `upcycle-agents`) | free | Prompt with the parts, sizes, joints and a fixed "must not appear" list (motors, cords, plugs, wiring) |
| 3 | Ask the price of the picture | code | `quote_image_generation` | free | 4 points, with a `quote_id` |
| 4 | Approve the picture | person | answered "Yes, picture now (4 pts)" | | |
| 5 | Make the picture | code | `create_image_generation` with the `quote_id` | 4 | job `c3a0d6e4eb6e4605b236004ca22e8338` |
| 6 | Wait, then download | code | `get_task` until `succeeded` | free | `web/public/hi3d/planter-concept.png` |
| 7 | Ask the price of the 3D model | code | `quote_generation` with `source_task_id` = the picture job | free | 45 points (30 geometry + 10 texture + 5 PBR) |
| 8 | Approve the 3D model | person | first answered no, later "quality" | | |
| 9 | Make the 3D model | code | `create_generation` with the `quote_id` and `confirmed: true` | 45 | job `284aa4cacd524f3998f6880df477c647` |
| 10 | Wait | code | `get_task`, polled about once a minute | free | `succeeded` in under 10 minutes; stages seen: geometry, then texture |
| 11 | Download at once | code | links from `get_task` | free | full GLB 48 MB, compressed GLB 12.6 MB, cover image, model page link |
| 12 | Make a copy for the web | code | `web/scripts/slim-glb.mjs`, `sips` for the textures | free | `web/public/hi3d/planter.glb`, 4.5 MB |
| 13 | Record the usage | code | `backend/data/hi3d-usage.jsonl` | | one line per paid job |
| 14 | Show it | code | `web/public/hi3d/work.json`, `Hi3dShowcase`, `ModelViewer` | | picture and model side by side with job ids and credits |

Total for the planter: 2 paid jobs, 49 points.

Later the same morning the same steps were run twice more, for the "burned" and "dumped" illustrations of a
standing fan shown beside the what-if figures: two pictures (jobs `80f5bf25f90149a99d512471e9fe420b` and
`42f5acac169d44f1ac78f3f5a118654d`, 4 points each) and two models (jobs `60fefbe96b6548b98d98577732e2df98` and
`6d3c9853d21a46b7b97b8da9ad47ba44`, 45 points each). The project owner approved all 98 points in one answer
before the first job. Total across all three objects: 6 paid jobs, 147 points.

## What went wrong, and the rule each one gives

- **A 3D quote with no reference picture is refused** (`INPUT_REJECTED`). Rule: the picture step always
  comes first, and the 3D step names the picture job as its source.
- **Download links expire.** They carry a signed key. Rule: download every output in the same run that
  sees `succeeded`; never store a Hi3D link as the model's address.
- **The raw model is too heavy for a web page.** Hi3D returned 1,988,330 triangles and two 8192 px
  textures. In the viewer that stalled the page for over a second. Rule: the app never loads the raw
  file. Step 12 is part of the recipe, not an extra.
- **The compressed GLB needs a decoder.** Hi3D's smaller GLB uses meshopt compression. Rule: the viewer
  sets the meshopt decoder, or it shows nothing.
- **Two wallets.** The API key used by `backend/src/hi3d.js` has 0 credits. Both jobs ran on a personal
  account through the Hi3D connector. Rule: the recipe states which wallet pays before it quotes.
- **A person can say no.** The first answer to the 45-point job was no. Rule: a refused step ends the
  run cleanly with the picture kept; nothing is retried without a new yes.

## Web copy settings that worked

| Setting | Raw from Hi3D | Web copy |
|---|---|---|
| Triangles | 1,988,330 | 150,000 |
| Colour texture | 8192 px | 2048 px, JPEG quality 80 |
| Roughness and metal texture | 8192 px | 1024 px, JPEG quality 75 |
| File size | 48 MB | 4.5 MB |
| Longest page stall while loading (Apple M4 Pro) | 1,131 ms | none above the page's own baseline |

Command: `node web/scripts/slim-glb.mjs <meshopt_simplifier.module.js> full.glb out.glb 150000 colour.jpg rough.jpg`

## The recipe an AI fills

The AI (ILMU) returns only this object. Every field is a choice from a fixed
list or a reference to something Kitar3D already holds. It contains no prompt text, no price and no link.

```json
{
  "schema": "kitar3d.hi3d-recipe/1",
  "source": { "session_id": "<upcycle session>", "design_revision": 0 },
  "picture": { "view": "three_quarter", "background": "plain_wall" },
  "model": { "quality": "quality", "textured": true },
  "web_copy": { "triangles": 150000, "texture_px": 2048 },
  "reason": "One or two plain sentences on why these choices fit this object."
}
```

| Field | Allowed values | Why the AI chooses it |
|---|---|---|
| `picture.view` | `front`, `three_quarter`, `top` | Which side shows how the parts join |
| `picture.background` | `plain_wall`, `workbench` | Thin wire parts need a plain background to be read correctly |
| `model.quality` | `fast` (10), `quality` (30), `master` (130) | Thin or detailed parts need more; a solid block does not |
| `model.textured` | `true`, `false` | `false` saves 15 points when only the shape matters |
| `web_copy.triangles` | 50,000 to 300,000 | Wire and mesh parts need more triangles to stay intact |

What code does with it:

1. Check the recipe against the lists above. Anything else is refused, not corrected.
2. Refuse unless the design passed the design check (`/api/design/check`).
3. Build the picture prompt from the design (`concept.js`), not from the AI's words.
4. Quote, show the price, and stop until a person approves that exact number.
5. Submit, poll, download, make the web copy, record the usage line.
6. Return the file paths, job ids and credits to the page.

## What is not built yet

- No endpoint runs this recipe. Today the steps were run by hand through the Hi3D connector.
- `backend/src/hi3d.js` covers steps 7 to 11 through the Hi3D API, but its wallet is empty, so that path
  has never completed a real job.
- Hi3D's API has no text-to-image endpoint (noted in `backend/src/image.js`); the picture step ran on the
  connector's image tool. Through the API, the picture has to come from another image service.
- The AI call that fills the recipe does not exist. Today a person chose quality and textured,
  the 150,000 triangles were picked by trying two sizes, and the view and background were whatever the
  prompt from `concept.js` produced. `picture.view` and `picture.background` are therefore proposed
  fields: `concept.js` does not take them yet.
