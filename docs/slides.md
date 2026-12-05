# Slides: brief

Owner: Bashirah. Follows the 10-slide pitch deck template from the HackDev x AIESEC pitching workshop.

**Direction, settled on 6 Dec: Kitar3D serves both households and organisations.** Two directions were written down within a day (organisations on 5 Dec, households with two agents on 6 Dec at 01:10 in `plan.txt`). The team keeps both. They are one product with two ways in:

- **Households and students are the story and the demo.** A broken fan, a photo, an honest answer.
- **Organisations are the scale.** The same parts logic applied to a list of written-off equipment, with a report.

Use the household flow for the first two minutes and the organisation report as the "and it scales" beat. Do not present them as two products.

For each template slide this brief gives what Kitar3D can honestly show today, where the fact comes from, and what is missing. Where it says "not found", leave the item out. Do not fill a gap with a made-up number.

## The pitch in five sentences

1. When a fan or a laptop stops working, people cannot see inside it, so they throw it away.
2. Kitar3D's first agent finds the faulty part and code decides: fix it yourself, take it to a shop, or it is not worth fixing. The line is repair cost against the price of a new one.
3. If it is not worth fixing, the second agent sends the electrical parts to recovery and helps the user build something from the safe parts with what they already own.
4. The same logic reads an organisation's list of written-off equipment and returns a report of what can be reused and what the disposal route costs the environment.
5. Burning and landfill appear only as a simulation. Kitar3D never recommends them.

## Read this first: the template and the judging do not match

The template is written for investors. The judges here score something else.

| Judging criterion (proposed, not final) | Weight | Template slides that serve it |
|---|---|---|
| Local need and potential impact | 30% | 2 Problem, 4 Market size |
| Innovation and creativity | 20% | 3 Solution, 8 Competition |
| AI integration | 20% | none |
| Prototype execution | 20% | none (7 Traction, partly) |
| Presentation and pitch | 10% | all |

Forty percent of the marks (AI and prototype) have no slide in the template. Keep the ten titles, use slide 3 for the live demo and slide 7 for what was built and tested, and add one slide on how the AI is used. Keep slides 5, 6 and 10 to one line each. The pitch is 3 minutes.

## Slide by slide

### 1. Title

- Name: Kitar3D. Tagline: "Snap. Kitar. Jangan buang."
- One line: tells you whether a dead device is worth fixing, and what to do with its parts if it is not.
- Track: 03 Climate Resilience and Circular Cities, plus the Hi3D special track.
- Picture: **no page exists yet.** Use a screenshot of the fleet report output, or a photo of an opened laptop.

### 2. The problem

Lead with the household half; give the organisation half one line or a second slide.

**Households**

| Point | Fact | Source | Evidence image |
|---|---|---|---|
| The pain | Replacing is often more worthwhile because of spare-part cost, limited repair access and hard-to-repair designs | The Star, 19 Oct 2026 | `04a-economics-of-repair.png` |
| How big | 12.2 kg of e-waste per person a year, third highest in ASEAN | The Star, 12 Feb 2026 | `01a-12.2kg-per-person.png` |
| | Less than 25% of e-waste is recycled | DOE, in The Edge, 18 Jun 2026 | `02a-under-25pct-recycled.png` |
| | 24.5 million units estimated to be discarded this year | DOE, in Bernama | `05b-24.5-million-units.png` |

Real scenario: a standing fan that hums but does not spin. The likely fault is a capacitor.

**Organisations**

Use the government's own words. The term is *pelupusan* (disposal) of an asset that is *tidak ekonomi dibaiki* (not economic to repair). "Total loss" is our shorthand; say it once and then use theirs.

| Point | Fact | Source |
|---|---|---|
| The status is official | Ten grounds for disposal, the first being "Tidak Ekonomi Dibaiki" | Treasury procedure AM 2.7, para 2 |
| Computers, printers, phones are e-waste | They "hendaklah dikendalikan dan dilupuskan mengikut Peraturan-Peraturan" on scheduled waste | AM 2.7, para 13.1 |
| Burn, bury and dump are still on the list | "Kaedah pemusnahan hendaklah menjadi pilihan terakhir": *ditanam, dibakar, dibuang, ditenggelam* | AM 2.7, para 20.1 |
| The procedure already wants parts saved | Usable spare parts "hendaklah ditanggalkan atau dikeluarkan terlebih dahulu untuk kegunaan akan datang" | AM 2.7, para 20.2.3 |
| The office pays | "Kos pengendalian pelupusan hendaklah ditanggung oleh Kementerian atau Jabatan" | AM 2.7, para 13.4 |
| There is a clock | Disposal within six months of approval | AM 2.7, para 8 |
| The penalty for getting e-waste wrong | Up to five years in prison and a fine of RM100,000 to RM10 million | Environmental Quality Act s.34B, as stated by the ministry in the Dewan Rakyat, 10 Feb 2026 |
| National scale | More than 55,000 tonnes of e-waste generated in 2024; 12.2 kg per person, third highest in ASEAN | The Star, 10 Oct 2025 and 12 Feb 2026 |
| Illegal processing is large | 5,291 tonnes seized at 11 illegal premises in Perak; 110 sites raided in one operation | The Star, 10 Sep 2025 and 6 Apr 2026 |

The AM 2.7 text was read from the official PDF: <https://ppp.treasury.gov.my/loadpdf/pindaan/0e561b3c-b974-4f31-8fb4-14552ff91072>. The PDF carries no date and is not merged with an amendment letter of 15 May 2025; say "the current procedure on the Treasury portal".

**Not found, so do not claim it:**

- How many government or school assets are written off each year. No public number exists. Each ministry reports it on form KEW.PA-32, but the totals are not published.
- Any news report of old government or school computers piling up in stores.
- That government offices actually burn or bury computers. The procedure allows destruction as a last resort; we have no evidence of how often it happens. Say "the procedure still lists it", not "the government burns them".

### 3. The solution

- One sentence: Kitar3D tells you whether a dead device is worth fixing, and what to do with its parts if it is not.
- Agent 1, diagnosis: photo and symptom in, faulty part out. Code then picks DIY repair, shop repair or not worth fixing.
- Agent 2, upcycling: electrical parts to recovery; safe parts plus what the user owns become a design, a concept picture, and build steps.
- For organisations: an asset list in, a parts plan and an impact report out.
- The what-if: burning and landfill as a simulation, marked "not recommended".
- This is the place for the live demo. Use the two flow diagrams from Storybook (`web/`, component `FlowDiagram`) if the page is not ready.

**The 50% rule needs care.** It compares repair cost with the price of a new item. The plan's fan table uses RM80 for a new fan and RM30 for shop labour; both are marked as placeholders by the team, so the ratios built on them (19%, 48%, 69%) must not go on a slide until someone has checked a real price and asked one repair shop. The rule itself has no source yet: say "a rule of thumb", not "the industry standard".

For a government body or a school, Kitar3D shows no marketplace links: an open-market sale of parts is not a method in AM 2.7. It quotes the paragraphs on spare parts (20.2.3) and on gifting equipment as training material (18.1) instead.

### 4. Market size

**No verified market figure in ringgit exists. Do not show TAM, SAM and SOM in RM.**

What can be shown:

| Level | Figure | Status |
|---|---|---|
| Whole problem | 55,000+ tonnes of e-waste a year; 24.5 million units | sourced (The Star); the two figures have different scopes |
| Households | Small appliances fall outside the planned take-back scheme, which is not yet in force | check the wording against The Edge, 18 Jun 2026 |
| Who must follow the procedure | Every ministry and department that holds movable assets | true by the procedure; a count of departments was not looked up |
| First target | One department's or one school's disposal list | a scenario; label it "scenario" |

### 5. Business model

**Not decided by the team.** One honest line: free for households; organisations pay a yearly licence for the report. Mark it "to be tested". Kitar3D does not promise money back from parts: no checked price data exists, so the report shows "no price found" for every part.

### 6. Go-to-market

See "Who we could work with" below. Nothing has been agreed with anyone; say "planned", not "partner".

### 7. Traction

There are no users. Show what was built and tested during the event:

- A working backend with 37 automated tests passing, and 10 interface components in Storybook with 39 tests passing.
- The fan repair path: a symptom in Malay is matched to a fault, steps are held back until the user confirms the plug is out, and a burnt motor is refused and handed on.
- Five device types with published material data: laptop, desktop PC, smartphone, inkjet printer, microwave oven.
- A fleet report: an asset list in Malay or English goes in, totals come out.
- Run once against the real AI service (ILMU): a description in Malay of a dead office laptop was recognised, the government answer came back with the AM 2.7 quotations, and repair was refused.

One run shows the path works. It is not an accuracy figure.

### 8. Competition

| Alternative | What it does | Gap Kitar3D fills |
|---|---|---|
| Repair videos and guides | General instructions | Not about your unit; no answer on whether fixing is worth it |
| iFixit FixBot | AI repair help; says itself that "AI sometimes gets things wrong" | See `evidence/09a-fixbot-limits.png` before claiming more |
| Buying a new one | The default | Kitar3D puts the repair cost next to it |
| The disposal forms (KEW.PA-19 to 23) | Record that an asset was disposed of and how | No view of the parts or of the impact |
| Licensed e-waste collectors | Collect and recover materials | They are the last step in Kitar3D, not a rival. Kitar3D decides what is taken out first |
| Refurbishers (for example SOLS Tech, MR DIY Foundation's laptop programme) | Repair working devices and donate them | They need devices that can be repaired; Kitar3D covers the ones that cannot |
| Carbon calculators | Give one figure per device | Not per part, no parts plan, no Malaysian procedure |

### 9. Team

Names, photos and one line each: Bashirah to collect. Known roles: backend (Irfan), AI (Neoh, Celine), slides (Bashirah).

### 10. Call to action

- One department or school willing to run its next disposal list through Kitar3D.
- An asset officer to check our reading of AM 2.7.
- A licensed recovery facility to confirm what happens to boards and batteries.

### Extra: how the AI is used (20% of the marks)

- Two agents with code between them. Purple means the AI decided, green means code decided; the Storybook diagrams use the same colours.
- **Built today:** the AI (ILMU, a Malaysian model) names the device from a photo or description and picks the fault from a known list. It does not write numbers, prices, steps or links; code builds those. Twelve rules check every answer: no step before the plug is out, a microwave is never opened, a battery pack is never opened, a drive is held until wiped, nothing may recommend burning or landfill.
- **Designed, not built yet:** the loop in which the agent chooses its next tool and asks follow-up questions, the 50% rule, the upcycling design with its code check, the concept picture and the Hi3D step. Show these as the design unless they are working by the walkthrough. Do not demo a recording as if it were live.
- When a figure does not exist, the answer says so.

### Required with the submission: disclosure

- AI tools and models used, including the AI assistants used to write code and documents.
- Data sources: the table in "Numbers" below and `evidence/README.md`.
- Hi3D proof: **none exists yet.** No 3D model has been generated.
- What was built during the event.

## Numbers that can go on a slide

For the fan: burning its plastic in a plant would make about 3.5 kWh, enough to run the fan for about 64 hours, and release about 5 kg of CO2. A capacitor costs about RM5 to RM15 (the team's estimate; label it). Do not use the older "4 kWh / 75 hours" or "65 hours".

All of these come out of the backend. Each device figure is for one typical published device of that type, not for a specific asset.

| Device | Mass | Recovery avoids (kg CO2e) | If burned in a plant (kg CO2) | Dioxins if boards are burned in the open (ng TEQ) | Mass with no factor |
|---|---|---|---|---|---|
| Laptop with charger | 2.78 kg | 0.9 to 1.2 | 2.3 | 27 | 1.87 kg |
| Desktop PC | 10.47 kg | 17.1 to 21.0 | 3.0 | 144 | 1.54 kg |
| Smartphone | 0.16 kg | 0.2 | under 0.1 | 3.4 | 0.12 kg |
| Inkjet printer | 8.24 kg | 8.9 to 11.4 | 15.7 | 48 | 0.48 kg |
| Microwave oven | 10.60 kg | 19.5 to 23.4 | 2.1 | no figure | 0.53 kg |

A worked example for a slide, using an **invented** asset list of 258 devices (120 laptops, 80 PCs, 40 phones, 15 printers, 3 microwaves; 1,333 kg). Label it "worked example":

- Licensed recovery avoids 1,680 to 2,077 kg CO2e.
- Burning the same devices in a plant releases 782 kg CO2 and makes 527 kWh, which replaces 389 kg CO2e of grid electricity.
- If the circuit boards were burned in the open: 15,621 ng TEQ of dioxins. The same boards in a modern incinerator: about 78 ng TEQ, 200 times less.

**What these numbers leave out, and must be said if asked:**

- Circuit boards, batteries and display panels have no published carbon figure per kilogram, so they are not counted. For a laptop that is two thirds of its mass. The laptop figure is therefore low.
- The recovery figures are US figures (EPA WARM), because no Malaysian ones were found. The grid figure is Malaysian (Energy Commission, Peninsular 2024: 0.740 kg CO2e per kWh, provisional).
- The device masses come from products made between 2005 and 2016. A current laptop is lighter.
- Open burning gives a lower CO2 figure than a plant only because much of the carbon leaves as soot and gases other than CO2. Do not present open burning as lower-carbon. Kitar3D does not show that figure.
- Lead, mercury and cadmium released per kilogram burned: not found. Kitar3D flags which parts contain them and gives no number.
- No carbon figure is given for a part that is reused, so the two options are not ranked by carbon.

Sources: EU Ecolabel notebook bill of materials (JRC, 2014); EuP Lot 3 and Lot 4 studies (2007); JRC116106 smartphone study; Gallego-Schmid et al. 2018 (microwave); US EPA WARM v16 (2023); worldsteel scrap fact sheet (2021); Netsch et al. 2024 (heating values); IPCC 2006 Guidelines; UNEP dioxin toolkit (2013); Suruhanjaya Tenaga grid emission factor. Full links are in `backend/data/factors.json` and in each file under `backend/data/library/`.

## Who we could work with

Nothing below is agreed with anyone. Use these on the go-to-market slide as "planned", and do not put a logo on a slide as if it were a partner. Facts were read on the pages linked, on 6 Dec 2026.

| Body | What it is | What fits Kitar3D | Catch |
|---|---|---|---|
| ILMU | Malaysian AI models from YTL AI Labs, built with Universiti Malaya ([ilmu.ai](https://www.ilmu.ai/)) | Kitar3D already runs on it for vision and text | An accelerator with MDEC was announced at launch in 2025; the site shows no open programme today |
| MRANTI | A government-linked company under MOSTI that speeds up technology commercialisation; runs MRANTI Park in Bukit Jalil ([about](https://mranti.my/about-us)) | The National Technology and Innovation Sandbox (NTIS), led by MOSTI with MRANTI in the secretariat: a place to test with a regulator in the room ([NTIS](https://mranti.my/innovators/grow/ntis)) | NTIS gives priority to products close to market, and funding needs a company that is at least 51% Malaysian-owned. MRANTI states no circular-economy programme |
| Cradle | The government's agency for early-stage startups, under MOSTI ([cradle.com.my](https://cradle.com.my/)) | CIP Spark: a conditional grant of up to RM150,000 over at most 18 months, open to a team of at least two people with at least one Malaysian ([CIP Spark](https://cradle.com.my/cip-spark/)) | Opening dates for the next intake were not found |
| HackDev | Ran the pitching workshop this deck follows | Community and mentoring | From the workshop deck only |

Team decision (6 Dec): the first step after the hackathon is to apply for Cradle CIP Spark. The NTIS sandbox through MRANTI is not being pursued for now; keep MRANTI off the go-to-market slide or show it as "later".

Where Kitar3D attaches inside government, for the same slide:

- Government assets are registered in the SPA system (movable assets), and disposal of ICT equipment needs a technical inspection and a disposal certificate (PEP) under AM 2.7. Kitar3D reads an asset list exported from such a register. We found no e-waste or parts module inside SPA. Sources: [Accountant General's asset FAQ](https://perak.anm.gov.my/images/JANM/AO/Perak/08-Soalan-Lazim/Aset/FAQ_ASET.pdf), [MOTAC FAQ](https://www.motac.gov.my/faq-sistem/14-pelupusan-peralatan-ict-e-waste/).
- The Circular Economy Blueprint for Solid Waste 2025-2035 was launched on 6 Aug 2024 and names digitalisation as one of five pillars ([The Star](https://thestar.com.my/news/nation/2024/08/06/housing-and-local-govt-ministry-launches-first-ever-circular-economy-blueprint-for-solid-waste)).
- The household e-waste regulation and producer-responsibility scheme are not in force, and no start date is known ([The Edge](https://theedgemalaysia.com/node/806821)). Do not say they are.

## Look

Very large bold headings, few words, three colours. Evidence screenshots are other publishers' pages: crop to the highlighted sentence and print the publisher and date under each. The existing screenshots in `evidence/` cover the household half. There is no screenshot of the AM 2.7 paragraphs yet: take one from the PDF, with the sentence highlighted.

## Still needed from the team

- A screenshot of AM 2.7 paragraphs 13.1 and 20.1.
- A decision on the business model line.
- The page (issue #14). Without it the demo is Storybook and the backend's report output.
- A real price for a new fan and one repair shop's labour charge, before any ratio is shown.
- The final judging criteria.
