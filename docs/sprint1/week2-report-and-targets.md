# Week 2 report (7–13 Dec) and this week's targets

Due **Fri 11 Dec, 11:59 PM** at eyic.e-yantra.org → Weekly Report. Any member can submit; only Raj
(lead) can edit afterwards. Week 1 is already marked "Missed". Fill the two `[mentor …]` gaps with
what actually happened before submitting. The report must stay honest; e-Yantra compares it with the
video and the review.

---

## Form fields (copy-paste)

**Team evaluation (1–10):** 6
(Honest: real progress this week, but a late start and Week 1 missed.)

**Title of this week's work** (≤150 chars):
> First end-to-end prototype: real Sentinel-1 radar per field, ripeness model with ranges, field-staff dashboard

**Issues faced** (≤2000 chars):
> 1. No partner sugar factory yet. We have no real sugar-meter (Brix) readings or registered field
> boundaries, so the field details and Brix readings in the prototype are synthetic and clearly
> labelled as such. This means our accuracy numbers are not yet meaningful.
> 2. Small fields. Many cane fields in Baramati are under 1 hectare, only a few Sentinel-1 pixels
> (10 m) wide, so per-field radar averages are noisy. We now average in linear power and drop edge
> pixels; GPS-marked boundaries from real registration will help more.
> 3. NISAR access. NISAR L-band data needs a NASA Earthdata account and processing we have not done
> yet, so this week's pipeline uses Sentinel-1 only.
> 4. Slow start. We missed the Week 1 report and started the build late in the sprint.
> 5. Slow downloads of geospatial libraries and radar data on our network slowed the first full run.

**What we worked on** (≤2000 chars):
> - Built a Python pipeline (`kapni build`) that selects 120 sugarcane-like fields in the
> Baramati / Indapur / Daund belt (ESA WorldCover cropland that stays green in the dry season on
> Sentinel-2), downloads real Sentinel-1 radar (VV, VH) for each field from Microsoft Planetary
> Computer since mid-2024, and computes per-field time series (65 passes per field, Aug 2024 – Nov 2026).
> - Built a first ripeness model per planting season (Adsali, Pre-seasonal, Suru) that predicts the
> week a field reaches the 18° Brix cutting level with a p10–p90 range, compared against the
> planting-date schedule. Leave-fields-out backtest on synthetic labels: 77.5% within ±1 week vs 35% for the planting-date schedule (MAE 4.9 vs 13.8 days); these numbers are not meaningful until we have real Brix records.
> - Built the field-staff dashboard (Next.js): harvest board with map and ranked list, field page
> with radar and Brix charts, today's "test next" list, phone GPS field registration, and Marathi /
> English SMS previews. Code: github.com/harshwardhan-kp/kapni-setu
> - Recorded the Sprint 01 progress video.
> - Mentor: [mentor discussion this week, e.g. reviewed the plan / suggested factories to contact /
> advised on …].

**What we plan to do** (≤2000 chars):
> - Contact 2–3 cooperative sugar factories near Baramati (with our mentor's help) for past
> sugar-meter records and permission for a small live trial.
> - Deploy the prototype publicly and harden it for the Sprint 02 review: real radar for all fields,
> faster loading, mobile checks.
> - Add NISAR L-band for a subset of fields and compare it with Sentinel-1 alone.
> - Improve per-field radar quality for small fields (speckle filtering, edge-pixel handling).
> - Replace synthetic Brix with real records as soon as any factory shares them, and re-run the
> backtest.
> - Submit the weekly report on time every Friday.

---

## Targets for this week (10 → 17 Dec): a pilot-ready prototype

"Pilot-ready" means a factory could start using it on day one: register real fields, enter real
Brix readings, and get a ranked list back, even before we have their history.

| # | Target | Done when | Owner |
|---|---|---|---|
| 1 | Progress video submitted | Unlisted YouTube link on the portal, **tonight (10 Dec)** | all |
| 2 | Week 2 report submitted | On time, **Fri 11 Dec** | Raj |
| 3 | Real radar for every field | `kapni build` runs end to end; every field has a real Sentinel-1 series | agent / Harshwardhan |
| 4 | Prototype live | kapni-setu.vercel.app shows the real-radar build; loads in < 3 s on a phone | agent / Harshwardhan |
| 5 | Pilot data intake | Real fields and Brix readings can be added (GPS registration, Brix entry, CSV import of a factory's sheet) and the ranking updates from them | agent |
| 6 | NISAR first look | NISAR L-band read for at least a few fields, shown next to Sentinel-1 (needs a NASA Earthdata account) | Harshwardhan |
| 7 | Factory outreach | 2–3 cooperative factories contacted, with a one-page pilot request | Raj, Harmannat, mentor |
| 8 | Review prep | 5-min live demo rehearsed for the Round 1 slot, **Thu 17 Dec, 14:00 IST** (Raj books the slot) | all |
