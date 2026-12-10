# KapniSetu — Impulse Sprint 01 progress video

**Due:** before 11 Dec 2026 (tonight), max 5:00, uploaded to YouTube as **Unlisted**, link pasted at
eyic.e-yantra.org → Impulse Sprint 01 → Team video. Any team member can submit.
**Target length:** 4:40 (leaves 20 s of safety under the 5:00 limit).

e-Yantra asked the video to "clearly show what works, what you are still building and the challenges
you have faced". The flow below covers each of those, in that order.

## Who says what

| Speaker | Who | Role in the video | Total talk |
|---|---|---|---|
| **B** | Raj Karshnia (team lead) | Opens, explains the problem and the idea, closes with honest status and next steps | ~2:10 |
| **A** | Harshwardhan | Demo: the live prototype and the pipeline | ~2:30 |

Numbers in `[brackets]` get filled in from the pipeline run before recording (see the end).

## Flow at a glance

| # | Time | Speaker | Audio file | On screen |
|---|---|---|---|---|
| 1 | 0:00–0:22 | B | `B01_intro` | Deck p1 (cover) |
| 2 | 0:22–1:02 | B | `B02_problem` | Deck p2 → p3 |
| 3 | 1:02–1:34 | B | `B03_idea` | Deck p4 → p5 |
| 4 | 1:34–1:48 | A | `A01_rules` | Prototype home page, still |
| 5 | 1:48–2:30 | A | `A02_board` | Prototype: Harvest board (map + ranked list) |
| 6 | 2:30–3:14 | A | `A03_field` | Prototype: one field's page, charts |
| 7 | 3:14–3:42 | A | `A04_tools` | Prototype: Test next → Register → Farmer SMS |
| 8 | 3:42–4:02 | A | `A05_pipeline` | Prototype: Method page (metrics table) |
| 9 | 4:02–4:32 | B | `B04_status` | Deck p13 (plan & risks) |
| 10 | 4:32–4:40 | B | `B05_close` | Deck p15 (the ask) → end card |

---

## Script

### 1 · B01_intro — Speaker B — ~22 s — Deck p1
> Namaskar. We are team Spark, from the Army Institute of Technology, Pune, and this is KapniSetu,
> for eYIC 2026, problem statement eight: crop maturity analysis. I'm Raj Karshnia, the team lead.
> In the next few minutes we'll show you the problem, what we have actually built in Impulse Sprint
> One, and what is still left to do.

### 2 · B02_problem — Speaker B — ~40 s — Deck p2, then p3 at "And the crop grows most…"
> In Pune district, sugarcane stays in the field for twelve to eighteen months, across three
> planting seasons: Adsali, Pre-seasonal and Suru. But the cutting order at most cooperative
> factories is still decided by planting date. Field staff check ripeness by hand, with a sugar
> meter, one field at a time, so most fields are never tested. Cut too early or too late, and the
> factory loses sugar recovery and the farmer loses income.
> And the crop grows most in the monsoon, exactly when clouds hide the fields from normal satellite
> photos.

### 3 · B03_idea — Speaker B — ~32 s — Deck p4, then p5 at "Radar satellites…"
> KapniSetu doesn't replace the sugar test. It decides which field to test and cut next.
> Each field is marked once with phone GPS.
> Radar satellites, Sentinel-1 today and NASA–ISRO's NISAR next, see through cloud every few days.
> A model learns each season's growth curve and predicts the week a field turns ripe, with a
> confidence range. The factory's own sugar-meter readings decide what "ripe" means.
> Harshwardhan will now show you what is working.

### 4 · A01_rules — Speaker A — ~14 s — Prototype home, still
> Thanks. Everything you'll see is running today at kapni-setu dot vercel dot app, and the code is
> public on GitHub. One rule we followed: anything synthetic is labelled "Synthetic" on screen.

### 5 · A02_board — Speaker A — ~42 s — Harvest board
> This is the harvest board, the page a cane development officer opens every morning.
> Our hundred and twenty demo fields in the Baramati, Indapur and Daund belt are on the map, coloured by status:
> ripe, test now, soon, or still growing.
> On the right is the ranked list. Each row shows the predicted ripe week, the range from the
> earliest to the latest likely week, and the date the planting-date schedule would give, so the
> difference from today's practice is visible on every row. Staff can filter by taluka, season
> or status.

### 6 · A03_field — Speaker A — ~44 s — Field page
> Let's open the top field. This chart is real Sentinel-1 radar for this exact field, from
> Microsoft's Planetary Computer: VV, VH and their ratio, over sixty-five satellite passes since
> August 2024, straight through the monsoon.
> Below it are sugar-meter readings against the cutting level of eighteen degrees Brix. These
> readings are synthetic for now, because we don't have a partner factory yet. The shaded band is
> the model's range, the dashed line is the planting-date schedule, and this sentence says why the
> field is ranked here.

### 7 · A04_tools — Speaker A — ~28 s — Test next → Register → SMS
> "Test next" turns the ranking into today's sugar-test route, grouped by village, with directions.
> Registration works on a phone: walk the field's corners with GPS and the area is calculated.
> And this is the farmer SMS, in Marathi and English. Actually sending it needs an SMS gateway;
> that is a next step.

### 8 · A05_pipeline — Speaker A — ~20 s — Method page
> Behind this is one command, "kapni build", which picks the fields, downloads the radar, trains
> the model and exports what you just saw. On synthetic labels the model is right within one week
> for seventy-seven percent of fields, against thirty-five percent for the planting-date schedule. Real numbers need
> real sugar-meter records.

### 9 · B04_status — Speaker B — ~30 s — Deck p13
> So, honestly, where we stand. Working: real radar for every field, the model with confidence
> ranges, the dashboard, registration and SMS drafts. Not yet: real sugar-meter records, NISAR in
> the pipeline, and live SMS. Our biggest challenges are finding a partner factory, and fields
> that are only a few radar pixels wide. Next, guided by our mentor Priya Nerkar, we are
> approaching cooperative factories around Baramati for past sugar-meter records, and adding
> NISAR L-band.

### 10 · B05_close — Speaker B — ~8 s — Deck p15, then end card
> KapniSetu: cut cane in the right week. Thank you.

---

## Recording instructions (both speakers)

- Record **one file per segment**, named exactly as in the table (`B01_intro.m4a`, `A03_field.m4a`, …).
  Phone voice memo is fine. WAV or M4A.
- Quiet room, phone 20–30 cm from your mouth, same place for all your files.
- Leave **1 second of silence** at the start and end of each file. If you stumble, pause and
  repeat the sentence; the editor will cut it.
- Pace: calm, about 140 words a minute. If a file runs more than 3 s over its target, re-record it
  faster rather than cutting words.
- Read the numbers as words: "kapni-setu dot vercel dot app", "eighteen degrees Brix".
- **Raj (B)** records B01–B05 (~2:10 total). **Harshwardhan (A)** records A01–A05 (~2:30 total).
- Put all 10 files in one folder and hand them over; the editing brief is in
  `docs/sprint1/video-edit-brief.md`.

## Numbers used (from the 10 Dec pipeline run)
- 120 fields; 65 Sentinel-1 passes per field, 23 Aug 2024 – 24 Nov 2026 (relative orbit 136, descending).
- Backtest on synthetic labels: model 77.5% within ±1 week (MAE 4.9 days) vs planting-date schedule 35% (MAE 13.8 days).
