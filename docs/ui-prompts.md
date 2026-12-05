# UI prompts for Kitar3D

Nine complete prompts, each for a different way the interface could look and behave. Every prompt stands alone: paste one whole block into a design or code generator. The first part of each block (product, how it works, honesty rules, build constraints) is the same; the last part is the version.

The flow described is the two-agent design by Neoh and Celine (diagnosis agent, rules in code, upcycle agent) together with the organisation report the backend already produces. Parts of that flow are not built yet in the backend: the repair-cost-against-new-price rule, the design JSON, the 2D concept image and the Hi3D step. A generated screen for those parts will have no real data behind it until they are.

## A. Scroll story landing page

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build the public landing page that introduces Kitar3D.

Feel: a calm, dark, cinematic scroll. Smooth inertial scrolling, sections that pin while their content changes, and one continuous 3D object - a single device - that comes apart as the visitor scrolls.

Sections, in order:
1. Hero: the name, the tagline, one sentence on what it does, one button "Try it with a photo". Behind it, the whole device, slowly turning.
2. "Open it up": pinned. As the visitor scrolls the device separates into its parts. Each part gets a label that comes from data: name, material, mass, and where it goes.
3. "Worth fixing?": the three outcomes (DIY repair, shop repair, not worth fixing) as three cards that light up one at a time. Show the rule in words: repair cost divided by new price, and is it safe.
4. "If not, make something": the safe parts drift to one side and reassemble into an upcycled object; the electrical parts move to a tray labelled licensed recovery.
5. "What if it were burned": the scene darkens. A plain panel lists what burning would release, each line with its source, under a fixed banner "Simulation - not recommended".
6. "For organisations": a short strip showing an asset list turning into a report.
7. Closing: the button again, and a line on how the numbers are sourced.

The 3D layer must accept a real model file (GLB) and a parts list as props. If no model is supplied, show a flat exploded diagram built from the parts list instead - do not ship a stand-in 3D object. Palette: near-black green background, one bright accent, one warning colour. Large headings, short lines.
```

## B. The tool: one photo to one answer

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build the main application screen, for a single device.

Layout: one column on mobile, two on desktop (left: conversation and trace, right: the device and the answer).

Flow of screens and states:
1. Start: a large drop area for a photo, a text field for the symptom ("Kipas berdengung tapi tak berpusing"), a selector for who is asking (household, government, school, company, NGO).
2. Working: the trace fills in step by step - "Identifying the item", "Asking you a question", "Checking the part photo" - with a counter "step 3 of at most 8". A question from the agent appears as a card the user must answer; a request for a part photo appears as a second drop area.
3. Verdict: one large card. It shows the outcome (DIY repair, Shop repair, Not worth fixing), and beneath it the working: repair cost, new price, the ratio, the safety check. Each line is tagged green ("code decided") and has its source. If a price is missing the card says so and explains that no verdict by cost can be given.
4. Outcome panels: a teardown guide with numbered steps (locked until "I have unplugged it" is confirmed); a job card that can be printed or shared; or a hand-over into upcycling.
5. A collapsed section at the bottom, "What if it were burned or dumped", always labelled simulation.

Tone: a careful technician. Short sentences. No celebration animations.
```

## C. Organisation dashboard: asset list to disposal report

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build the screen an asset officer in a government department, school or company uses.

Flow:
1. Upload: drop a CSV or paste rows. Show the columns that were recognised (Malay or English headers such as jenis, kuantiti, no siri) and let the user fix a mapping.
2. Matching: a table of rows with the device type each was matched to. Rows that match nothing are kept in a separate list titled "Not matched - not counted". They are never guessed.
3. Report: a header with the totals (devices, total mass), then three blocks side by side:
   - Reuse or sell the parts: mass kept in use, count of parts with no price found.
   - Upcycle: mass kept in use, recipes available.
   - Licensed recovery: carbon avoided, as a range, with "mass not counted" shown as its own bar segment.
   Below, a clearly separated block "What if - simulation, not recommended": carbon from burning, electricity made, grid electricity replaced, dioxins if circuit boards were burned in the open.
4. Hazards: a row of counters (devices containing lithium, lead, mercury, possible flame retardants, high voltage).
5. For government and schools: a panel "What the procedure says" with the quoted paragraphs of AM 2.7 and the list of forms, and no marketplace links.
6. Export: a print layout on A4 with every figure followed by its source and a list of caveats at the end.

Look: a serious records tool. Dense tables, restrained colour, numbers set in a tabular typeface. Charts are bars and stacked bars only; every chart shows the uncounted part.
```

## D. Agent workspace: watch both agents think

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build a screen whose main subject is the two agents and the rules between them, for a live demonstration to judges.

Centre: a vertical flow diagram that is the real state of the run, not an illustration. Nodes: Photo and symptom -> Diagnosis agent (with its three tools inside) -> Rules in code -> DIY repair / Shop repair / Not worth fixing -> for the last one, Upcycle agent -> Check design -> 2D concept image -> Vision check and user review -> Hi3D image to 3D / Steps and recipe. The node that is running pulses; finished nodes show a one-line result; nodes not reached stay dim. Purple nodes are AI decisions, green nodes are code decisions, neutral nodes are inputs, outputs or outside services, with the legend always visible.

Right side: the trace as a list. Each entry shows the tool called, a short input, a short output, the time taken, and which rule approved, rewrote, asked or denied it. A denied entry shows the reason in full.

Left side: whatever the user must do now - answer a question, add a photo, confirm a safety step, approve a price.

Counters at the top: steps used out of the maximum, and credits spent.

The diagram and the trace are driven only by an array of trace entries passed in as props.
```

## E. Upcycle studio: from parts to a thing you can build

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build the upcycling experience that starts when a device is not worth fixing.

Screens:
1. Sort: two trays. "Electrical parts - to a scrap buyer or licensed e-waste recovery" (locked, cannot be dragged out) and "Safe parts you can use". Each part is a chip with its name, material and mass.
2. Your inventory: the user lists the materials and tools they own, by typing or picking chips. Nothing they do not own may appear in a design.
3. Preferences: three or four short questions from the agent (what it is for, where it will stand, how much time).
4. Design: a card with the design in words - what it is, which parts it uses, which owned materials and tools - and a check panel from code: "Uses only items you own: yes", "Uses no electrical parts: yes". A failed check blocks the next step and says why.
5. Concept image: the generated 2D picture, large, with a text box "What should change?" and a history strip of earlier versions. States: generating, failed, no image service configured.
6. Make it 3D: a panel that shows the price in credits and the balance, and a single button to approve. It can be used once per design. States: not yet approved, running, done, failed, not enough credits.
7. Build: numbered steps beside the 3D view; each step highlights the part it uses. A "Save this build" action at the end.

Feel: a workbench. Warm neutrals over the dark base, generous spacing, a sense of making.
```

## F. Mobile field scanner

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build a phone-only version for someone standing in a storeroom with a pile of dead devices.

One hand, thumb reach, large targets. Screens:
1. Camera first: a full-screen viewfinder with one button. After the shot, one field for the symptom with a microphone option.
2. Result sheet that slides up: device type, the verdict, the two or three actions. Swipe up for the parts list.
3. "Add another" keeps a running list for the session; the list can be turned into the organisation report.
4. Safety interruptions take the whole screen and need a deliberate confirm (hold to confirm).
5. Works with a poor connection: show what is queued and what failed, with a retry.

Each row in the running list shows the device type, the verdict and a small mark if any figure is "Not measured yet".
```

## G. Friendly guide with a character

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build a warmer version for households and students, led by a small character.

The character has six moods supplied by the backend - thinking, curious, happy, warning, confused, proud - and is drawn as a simple shape with a face, never a mascot that covers content. It sits beside the conversation and changes mood with each response.

The conversation is the interface: the user sends a photo and a sentence; the character replies with short cards - a question, a part highlighted in the 3D view, the verdict, the next step. Safety cards use the warning mood and cannot be dismissed without an answer.

Keep every honesty rule: the character may be friendly but may not round a number, hide a missing value, or sound sure when the item confidence is low. When it does not know, it says "I do not have a figure for that" and shows why.

Rounded shapes, a slightly lighter palette than the other versions, one typeface.
```

## H. The report as a document

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Design and build the printed and shared output: a disposal and reuse report for one device or for a whole asset list.

It is a document, not a dashboard. A4 portrait, also readable on a phone.
Structure: title block (organisation type, date, number of devices); a one-paragraph summary written from the data; the options table; the licensed recovery section; the what-if section inside a bordered box headed "Simulation - not recommended"; hazards; for government and schools, the quoted paragraphs of the procedure and the forms; then "How these figures were worked out", listing every source with its link; then "What is not counted and why".

Every figure in the body has a superscript number that points to its source in the list. Missing figures are printed as "Not measured yet" in the table cell, with a footnote. No decorative charts; one stacked bar per device type showing kept in use, recovered, and not counted.
```

## I. Component library brief (for Storybook)

```text
PRODUCT
Kitar3D ("Snap. Kitar. Jangan buang." - Malay for "Snap. Cycle. Don't throw away.") is a Malaysian web tool for electrical devices that have stopped working: fans, laptops, desktop PCs, phones, printers, microwave ovens. It answers one question honestly: is this worth repairing, and if not, what is the best thing to do with its parts? Users are households and students, and organisations (government offices, schools, companies, NGOs) that hold written-off equipment. The interface is in English with Malay accepted everywhere a user types.

HOW IT WORKS (two AI agents, with rules in code between them)
1. Input: a photo and a symptom, typed in Malay or English. An organisation can upload an asset list (CSV) instead.
2. Diagnosis agent: loops through three tools - identify the item, ask the user a question, check a photo of a part - until it is confident, at most 8 steps. Every step is shown to the user as a trace.
3. Rules in code (not AI) then decide: repair cost divided by the price of a new one, and whether the part is safe to handle.
   - DIY repair: safe part, under 50% -> a step-by-step 3D teardown guide.
   - Shop repair: under 50% including labour -> a job card to take to a repair shop.
   - Not worth fixing: 50% or more -> the upcycle agent.
4. Upcycle agent (only for "not worth fixing"): electrical parts go to a scrap buyer or licensed e-waste recovery. Safe parts (for a fan: blade, guard, base) plus the user's own materials and tools go to the agent, which asks preferences, writes a design, and revises it. Code checks the design: owned items only, no electrical parts. Then a 2D concept image is generated; the user reviews it and types changes until satisfied. Only after approval, and once, Hi3D turns the image into a 3D model (this costs credits: show the price and ask first). The user then gets build steps and a recipe, and can save the result.
5. What-if: burning or landfill is shown only as a simulation of what it would release. It is always labelled "Simulation - not recommended". Nothing in the interface may suggest it as an option.
6. Organisation mode: an asset list becomes a report with totals per device type, mass kept in use, carbon avoided by licensed recovery, hazards, and the rows that could not be matched. For government and schools there are no marketplace links; the report quotes the Treasury disposal procedure (AM 2.7) instead.

HONESTY RULES (these are product rules, not style preferences)
- No invented numbers, statistics, testimonials, logos, partner names or user counts anywhere, including hero sections and empty states.
- Every number is passed in as data with a source. Show the source next to it or one tap away. A value that is null is shown as "Not measured yet" with the reason, never as 0 and never hidden.
- A value marked estimated carries an "estimate" tag. A value marked upper_bound carries "at most".
- Use a constant legend wherever a decision is shown: purple = the AI decided, green = code decided, neutral = input, output or outside service.
- Safety states are first-class screens, not toasts: "Confirm it is unplugged", "This part must not be opened" (battery pack, charger, power supply), "Wipe the drive first", "This device holds a dangerous charge and is never opened" (microwave).

BUILD CONSTRAINTS
- React with TypeScript. Plain CSS in .css files using class names and CSS custom properties for tokens. No Tailwind, no inline styles, no CSS-in-JS, no UI kit.
- Every component takes its data as props; no component hardcodes copy that looks like data. Build each component with Storybook stories for every state it can reach: default, loading, empty, error, null value, long Malay text.
- Accessible: keyboard reachable, visible focus, WCAG AA contrast, respects prefers-reduced-motion.
- Mobile first, then desktop.

THIS VERSION
Do not design pages. Design and build the component library that all Kitar3D screens are assembled from, each with Storybook stories.

Tokens (CSS custom properties): colour roles (background, surface, text, muted text, line, accent, AI purple, code green, warning, danger), spacing scale, radius, type scale, motion durations and easing.

Components and the states each must have:
- Figure: a number with unit, label, source, and tags. States: value, null ("Not measured yet"), estimate, upper bound, long label.
- DecisionBadge: AI decided / code decided / input-output.
- FlowNode and FlowDiagram: idle, running, done, denied, not reached.
- TraceEntry and TraceList: tool call, question, denial with reason, empty list, step limit reached.
- PhotoDrop: empty, dragging, uploading, has image, error.
- QuestionCard: single choice, free text, answered.
- SafetyGate: unplug, do not open, wipe the drive, high voltage; unconfirmed and confirmed.
- VerdictCard: DIY repair, shop repair, not worth fixing, cannot decide (a price is missing).
- PartChip and PartsTray: sellable, sealed, data-bearing, hazard flags, mass unknown.
- OptionCard: reuse or sell, upcycle, licensed recovery.
- WhatIfPanel: always with the simulation banner; with and without dioxin figure.
- RecipeCard: allowed, refused with reason, guide link present or absent.
- ConceptImage: generating, ready, failed, no service.
- CreditApproval: price and balance, not enough credits, approved, running, done.
- StepList: locked, current step, done.
- FleetTable and UnmatchedList.
- SourceList and Caveats.

Each story takes realistic data shaped like the backend's responses. No story invents a statistic.
```
