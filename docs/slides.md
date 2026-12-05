# Slides: brief

Owner: Bashirah. Follows the 10-slide pitch deck template from the HackDev x AIESEC pitching workshop.

**This brief replaces the earlier one.** Kitar3D changed direction on 5 Dec: it is now a tool for organisations (government bodies, schools, companies, NGOs) that hold written-off electrical equipment. The household repair story, the "4 kWh / 75 hours" fan figure and the repair-cafe plan are no longer the pitch. If a slide still uses them, replace it.

For each template slide this brief gives what Kitar3D can honestly show today, where the fact comes from, and what is missing. Where it says "not found", leave the item out. Do not fill a gap with a made-up number.

## The pitch in four sentences

1. Every government office, school and company ends up with laptops, PCs, phones and printers that are not worth repairing. In government this is a formal status: *tidak ekonomi dibaiki*.
2. The Treasury's own disposal procedure still lists burying, burning and dumping as a last resort, and treats the device as one lump. Nobody sees what is inside it.
3. Kitar3D takes an asset list or a photo, opens each device into its parts, and gives two options for them: reuse or sell the parts, or upcycle them. Whatever is left goes to licensed recovery.
4. It also shows, as a simulation only, what burning or dumping the same devices would release. Kitar3D never recommends that route.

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
- One line: turns a list of written-off devices into a parts plan and an impact report.
- Track: 03 Climate Resilience and Circular Cities, plus the Hi3D special track.
- Picture: **no page exists yet.** Use a screenshot of the fleet report output, or a photo of an opened laptop.

### 2. The problem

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

- One sentence: Kitar3D opens a written-off device into its parts and tells the owner what each part can still do.
- Three steps: upload an asset list (or snap one device); Kitar3D matches each device to a parts file; it returns two options and a report.
- The two options: **reuse or sell the parts**, and **upcycle**. What neither option uses goes to **licensed recovery**, which is the last step Kitar3D recommends.
- The what-if: burning and landfill are shown as a simulation, marked "not recommended", so the owner sees what the old route would cost.
- This is the place for the live demo.

For a government body or a school, Kitar3D shows no marketplace links: an open-market sale of parts is not a method in AM 2.7. It quotes the paragraphs on spare parts (20.2.3) and on gifting equipment as training material (18.1) instead, and tells the user to confirm the method with their asset officer. For a company or an NGO it shows search links for each part.

### 4. Market size

**No verified market figure in ringgit exists. Do not show TAM, SAM and SOM in RM.**

What can be shown:

| Level | Figure | Status |
|---|---|---|
| Whole problem | 55,000+ tonnes of e-waste a year; 24.5 million units | sourced (The Star); the two figures have different scopes |
| Who must follow the procedure | Every ministry and department that holds movable assets | true by the procedure; a count of departments was not looked up |
| First target | One department's or one school's disposal list | a scenario; label it "scenario" |

### 5. Business model

**Not decided by the team.** One honest line: a yearly licence per organisation, with the report as the product. Mark it "to be tested". Kitar3D does not promise money back from parts: no checked price data exists, so the report shows "no price found" for every part.

### 6. Go-to-market

See "Who we could work with" below. Nothing has been agreed with anyone; say "planned", not "partner".

### 7. Traction

There are no users. Show what was built and tested during the event:

- A working backend with 37 automated tests passing.
- Five device types with published material data: laptop, desktop PC, smartphone, inkjet printer, microwave oven.
- A fleet report: an asset list in Malay or English goes in, totals come out.
- Run once against the real AI service (ILMU): a description in Malay of a dead office laptop was recognised, the government answer came back with the AM 2.7 quotations, and repair was refused.

One run shows the path works. It is not an accuracy figure.

### 8. Competition

| Alternative | What it does | Gap Kitar3D fills |
|---|---|---|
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

- The AI (ILMU, a Malaysian model) does one job on this path: it names the device from a photo or a description. It answers from a list of device types the system knows.
- It does not write numbers, prices, steps or links. Code builds those from the device file and a table of sourced figures.
- Twelve rules check every answer. The ones to mention: nothing may recommend or lead to burning or landfill; a high-voltage device such as a microwave is never opened; a battery pack or power supply is never opened; a storage drive is held back until the user confirms it has been wiped.
- When a figure does not exist, the answer says so. The report shows `null` and "mass not counted", not a guess.

### Required with the submission: disclosure

- AI tools and models used, including the AI assistants used to write code and documents.
- Data sources: the table in "Numbers" below and `evidence/README.md`.
- Hi3D proof: **none exists yet.** No 3D model has been generated.
- What was built during the event.

## Numbers that can go on a slide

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

Very large bold headings, few words, three colours. Evidence screenshots are other publishers' pages: crop to the highlighted sentence and print the publisher and date under each. The existing screenshots in `evidence/` are about household e-waste; only `01a`, `05b` and `06a` still fit this pitch. There is no screenshot of the AM 2.7 paragraphs yet: take one from the PDF, with the sentence highlighted.

## Still needed from the team

- A screenshot of AM 2.7 paragraphs 13.1 and 20.1.
- A decision on the business model line.
- Someone to build the page; without it the demo is the report output only.
- The final judging criteria.
