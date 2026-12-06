# Methods

How Kitar3D reaches each answer, and how the work was tested. The principle throughout: the AI proposes and code decides. Money, mass, energy and emission figures (RM, kg, kWh, CO2e) are either from a named source or typed by the user; when neither exists the answer is "cannot decide" or "not measured yet", never a guess. Two exceptions: sizes in an upcycle design are written by the AI, and the offline stand-in designer (`design-mock.js`, used only with no ILMU key) has a few fixed figures with no source.

## 1. The repair-worth rule (the 50% rule)

`backend/src/worth.js`. Code decides; the AI is not asked.

```
ratio = repair cost / price of a comparable new unit

DIY repair         the part is safe to replace yourself, and part cost < 50%
Shop repair        not safe to do yourself, and part + labour < 50%
Not worth fixing   anything else -> upcycle path
Cannot decide      a needed price is missing; the missing figure is named
```

- The upper end of the part's price range is used, so the ratio is the worst case.
- The owner can type a different new price, part cost or labour cost. The rule is run again and shown as a what-if; the verdict from the device file stays.
- Each result carries its inputs with their sources and the working, so the page can show how the answer was reached.

## 2. Rules on every AI answer

`backend/src/hooks.js`. Every repair suggestion (the `/api/aspect/*` answers and the diagnosis agent's fault report) passes through 13 rules before a user sees it. Designs pass `validateDesign` and the design check instead, ideas pass the idea rules, and the questions the AI asks the user pass no rule. Each rule returns approve, rewrite, ask or deny; the strongest wins (deny > ask > rewrite > approve), and each writes one line to a log shown on the page.

| Rule | What it enforces |
|---|---|
| `knownFaultsOnly` | The AI may only name faults that exist in the device file |
| `noHighVoltageTeardown` | Appliances that hold dangerous voltage are never opened by a user |
| `confidentItem` | Below 0.6 confidence in what the item is, ask instead of guessing |
| `unplugFirst` | No teardown step until the user confirms the plug is out |
| `templateLinksOnly` | Links come from templates in code; any other link is dropped |
| `sourcedNumbersOnly` | The AI's text may not state prices or measurements; numbers come from the table |
| `patchAllowedFieldsOnly` | The AI may change only status, highlight and joint value, on parts that exist |
| `noBurningFlameRetardant` | Flame-retardant plastic is never sent to burning. Not reached today: no parts file routes a part to energy |
| `neverRecommendBurnOrLandfill` | Burning and landfill appear as a simulation only |
| `doNotOpenParts` | Battery packs, power supplies and magnetrons are never taken apart |
| `checkedDesignOnly` | A rejected upcycle design is removed. Not reached today: no aspect carries a design. The loop that sends design errors back to the AI is in `upcycle.js` |
| `wipeDataFirst` | A drive leaves an organisation only after it has been wiped |
| `repairWorthIt` | The tier is recomputed from the device file, overwriting whatever anyone else wrote |

## 3. Checking an upcycle design

`backend/src/design-check.js`, run by code before a design is stored or drawn. `/api/hi3d/generate` takes only a picture and checks no design. A design is rejected when it

1. uses a material or tool the user did not list, or a part the device does not have;
2. uses an electrical part, or needs wiring or mains power;
3. opens a part the device file marks do-not-open.

All failures are reported at once, with the rule and the item named, so the AI can fix them in one revision. Hot or sharp tools add a warning but do not reject.

### Stability, computed by code

`backend/src/stability.js`. The designer now states, for every piece, its size as placed (h is the vertical height), what it rests on (the ground or another piece) and a sideways offset. From that layout and the part masses in the device file, code computes rigid-body statics on boxes:

- mass counted, and the centre of mass: the mass-weighted mean of the piece centres;
- the base: the convex hull of the footprints of the pieces that rest on the ground;
- whether it falls on its own: the centre of mass lies outside the base;
- the tilt it survives: atan(distance from the centre of mass to the nearest base edge / height of the centre of mass);
- the sideways push at the top that tips it: mass x that distance / height;
- the weight on the far edge of the top piece that tips it, by moments about the base edge; none when the top does not overhang;
- any piece given larger than the part it comes from.

A piece cut smaller than its part is given that share of the part's mass. A design that falls is sent back to the designer once, with the figure; the reviewer is given the figures and its own stability score is thrown away when code has computed one.

Limits, stated on the page as well:

- Every part mass and size in the device files is an estimate. Materials the user owns (a jar, string, cloth) and whatever the object will hold have no mass on file, so they are named as not counted and never guessed. The figures are for the empty object.
- Each piece is a box with its mass at its centre. A wire guard and a solid block of the same outline are the same to this sum.
- Joints are taken as rigid. Nothing here says a cable tie, a knot or friction holds; in these designs that is usually the weaker point.
- No pass mark is applied to the tilt angle, because no sourced threshold is on file. Only "the centre of mass is outside the base" is treated as a failure.
- Hanging and wall designs are not checked: they depend on fastener strength, for which there is no data.
- The layout is the AI's own statement of where things go. The check is only as true as that statement, and the 3D drawing on the page is built by a separate rule, so the two can differ.
- Measured on 6 Dec 2026 with the real AI service on a standing fan: four of four free-standing designs that passed the code check came with a usable layout, and all four stood (tilt 22 to 63 degrees). One request never produced a valid design at all (step lists without piece ids, three times) and fell back to the fixed offline design. Run only on the standing fan.

### The design review

`backend/src/design-review.js`, with the loop in `backend/src/upcycle.js`. The code check says whether a design is allowed, not whether it is any good. After a design from the AI passes the code check, a second AI call reviews it. The reviewer is given what code decided (each rule's result, tool warnings, the parts withheld for recovery), the design, the real part sizes from the device file, the materials and tools the user owns, and what the user asked for (place, what it should hold, notes, answers, and a change request if there is one). It scores usefulness, fit to the request, size fit, stability and buildability from 1 to 5 and names a problem and a fix for each low score.

Code, not the reviewer, turns the scores into a verdict: any score of 2 or under sends the design back to the designer with the problems, once. A redraft must pass the code check again (two tries, the second told what was rejected) and is then reviewed again. Every reviewed draft is kept and the one with the fewest low scores is shown, because a redraft can come back worse. A change the user asked for is reviewed but never redrafted, so the reviewer cannot undo it. If the reviewer fails or answers something else, the design is shown as not reviewed. The offline designer's fixed designs are not reviewed.

Limits, measured with the real AI service on 6 Dec 2026 on a standing fan:

- Three designs written to be poor but allowed (a base hung from tape, a 110 cm pole standing in a jar, a piece larger than its part) were all scored low, with the wrong sizes named against the device file.
- Of seven real designs reviewed before stability was computed by code, none reached a verdict of good; the reviewer scored stability 2 on every one. With code computing it, four of four free-standing designs stood, so that score was the reviewer's guess, not a finding. With two redrafts allowed, the first draft was the best in two of four runs, and with one redraft in three of three. The redraft rarely improves the design; the review's value is the named problems, not the loop.
- The scores are not stable: the same design family moved from 5 to 1 on size fit between drafts.
- It is one AI judging another AI's text. Nothing is measured or built, the reviewer's own suggested fixes are not checked, and it has stated wrong facts (it called a plastic base steel).
- A design start took 16 to 20 seconds with the review and one redraft, against 5 to 9 seconds for the design call alone.

## 4. Items without a parts file

`backend/src/catalogue.js`, `backend/src/ideas.js`, `backend/data/catalogue.json`.

- The catalogue lists 122 kinds of item with their shape, hazards and whether the item may be reused whole. A name is matched by its longest name or alias as whole words.
- Six hazards are on a never-keep list (lithium battery, lead-acid battery, mercury lamp, leaded CRT glass, refrigerant, radioactive source). An item with any of them is refused by code and the AI is never asked for ideas.
- For other items the AI proposes ideas; code keeps only those that pass the idea rules and at most three add-ons from a fixed list, draws each from the item's shape, and shows the ideas it dropped.
- The catalogue was compiled with AI help and is not sourced row by row. The file says so in its `basis` note and the page repeats it.

### Several items, one idea

`backend/src/combine.js`, `backend/src/improve.js`. The owner sends two to six photos. The AI names each one; code decides which may be used: a device whose file says high voltage or holds a battery is refused, a catalogue type that may not be kept is refused, and an item the AI is under 0.6 sure of is left out. With fewer than two allowed items code stops before the AI is asked. Otherwise the AI invents ideas that join the allowed items by photo number, and code drops any idea that uses a refused item, joins fewer than two, takes a piece off an item, or breaks an idea rule (closed, unpowered, no food, no flame). Nothing is stored.

The improver is a second AI call, made only when the user asks, that criticises the ideas and rewrites them; code checks the rewritten ideas with the same rules.

"Make this one", on these ideas and on the ideas for a single item, turns a chosen idea into a picture and then a 3D model on the user's own Hi3D account. The idea comes back from the browser, so code checks it against the same rules again before building the picture prompt from its title, description and each item's role. Each of the two paid steps shows its price first and runs only on the user's approval. The picture and the model show what the idea could look like; nothing checks that the object can be built or stands up.

Two limits. The rules are word patterns, written from leaks seen in real answers ("remove the fan blades", "fill the motor housing with soil", "holds a candle"), so a new wording can still get through. And no rule checks that an idea would stand up: the page says the ideas are not checked designs.

## 5. What happens to the materials

`backend/src/simulate.js` is the one calculator for recovery, burning and landfill figures. It works from the device file and `backend/data/factors.json`. Where the table has no sourced figure, the result is null with a note. Circuit boards, lithium-ion batteries, displays and mixed material have no factor entered, and PVC has none for recycling. Flame-retardant plastic is reported separately and is not added to the energy figure.

## 6. Written-off equipment lists

`backend/src/fleet.js` turns an organisation's list of written-off equipment into totals using the same device files and the same calculator. The options offered for a written-off device are in `backend/src/aspects/total-loss.js`, which quotes the Treasury procedure AM 2.7 paragraph by paragraph and does not interpret it.

## 7. Facts and sources

Problem figures on the slides and the site come from named articles, with the highlighted passage kept as an image in `evidence/`. [slides.md](slides.md) maps each figure to its source and lists what must not be claimed (no market size in ringgit, no user numbers).

## 8. Testing

| What | How | Last result (6 Dec 2026) |
|---|---|---|
| Backend | `node --test` in `backend/` | 103 pass |
| Interface | Storybook stories as tests, accessibility failures count as errors | 207 pass, 0 accessibility violations |
| Identification | A set of 33 e-waste cases against the real ILMU service | 33 of 33, not rerun after the last day's changes |
| Hi3D | Real jobs, listed in `backend/data/hi3d-usage.jsonl` (entered by hand for jobs on a user's own account) | 9 jobs, 241 credits |
| Layout | Every story loaded in Chromium at 375, 768, 1280 and 1920 px, reporting overflow in pixels | Overflow at 375 px; from 768 px up only a 21 px label in `CostSheet`, which may be intended. Firefox and WebKit not run |
| Live site | Scripted browser runs of the full flows | Kettle ideas, fridge refusal, design-to-3D, refresh keeping work, Hi3D sign-in |

## 9. What has not been done

- No testing with real users.
- No independent check of the catalogue rows.
- No pixel-level comparison across browsers.
- When the AI reads a photo of a part, its "confirmed" verdict marks the part faulty; code only checks that the verdict is one of three allowed values.
- The labour cost for a fan repair has no source, so faults that need a shop return "cannot decide", unless the part alone already costs 50% or more of a new fan (the burnt motor does: RM 300 against RM 129, so it is "not worth fixing").
