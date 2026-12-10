# KapniSetu — agent brief

KapniSetu is team **spark (eYIC#1461)**'s entry in the **e-Yantra Innovation Challenge (eYIC) 2026–27**,
theme Agriculture, problem statement **EYICPS#8 — Crop maturity analysis**.

**One line:** rank sugarcane fields in Pune district by how close they are to harvest, using
satellite radar (Sentinel-1 now, NISAR next) so cooperative sugar factories cut the ripest cane first.

## Context from the locked proposal (do not contradict it)
- Today cutting order is decided mostly by planting date. Factory staff test ripeness by hand
  (refractometer / Brix) field by field, so they check only a few fields.
- Monsoon clouds hide fields from optical satellites; **radar (SAR) sees through clouds**.
- Each field is marked once with phone GPS at cane registration.
- NISAR (ISRO+NASA, 12-day repeat, L-band on NASA ASF, S-band on ISRO Bhoonidhi) + Sentinel-1
  (C-band, since 2015) track each field every few days.
- A model learns growth curves per planting season — **Adsali** (planted Jul–Aug, ~16–18 months),
  **Pre-seasonal** (Oct–Nov, ~14–15 months), **Suru** (Jan–Feb, ~12 months) — and predicts the week
  each field becomes ripe.
- **Radar cannot measure sugar.** A field counts as ripe when the factory's refractometer reading
  reaches the cutting level. These readings train and correct the model.
- Every prediction shows how sure it is (an interval, not just a date).
- Always compared against the planting-date schedule baseline.
- Outputs: ranked field list + map for factory staff; SMS alerts to farmers (Marathi + English).
- Target: ripe week correct within ±1 week for 70% of 100+ fields, and better than the
  planting-date schedule.

## Current milestone
Impulse Sprint 01, Round 1 evaluation on **Thu 17 Dec 2026, 14:00 IST**: a live demo for e-Yantra
reviewers. We need a working, honest end-to-end prototype, deployed at https://kapni-setu.vercel.app.

## Honesty rules (important — reviewers are engineers)
- We do **not** yet have a partner factory's Brix readings or real registered field boundaries.
  Anything synthetic must be labelled synthetic in data (`"synthetic": true`), in the UI (a visible
  badge), and in the README. Never present synthetic numbers as measured results.
- Radar backscatter used in the demo must be **real** Sentinel-1 data pulled by the pipeline, not made up.
- Do not claim NISAR data is ingested until code actually reads it. Show NISAR as "next" in the UI/README.

## Repo layout
```
pipeline/   Python (uv) — fetch Sentinel-1, per-field time series, model, export JSON
web/        Next.js (App Router, TypeScript, Tailwind) — the dashboard, deployed on Vercel
data/       small shared artefacts (field GeoJSON, exported JSON) — keep total < 20 MB
docs/       short notes: method, data sources, evaluation
```
The pipeline writes JSON into `web/public/data/` (the contract below). The web app reads only that.
No database for this milestone; new field registrations / Brix readings in the UI are stored in
`localStorage` and can be exported as JSON.

## Data contract (`web/public/data/`)
`fields.geojson` — FeatureCollection; each Feature: Polygon geometry (WGS84) and properties:
```json
{ "id": "F001", "name": "Field F001", "village": "Malegaon Bk", "taluka": "Baramati",
  "farmer": "Demo farmer 1", "area_ha": 0.8, "season": "Adsali|Pre-seasonal|Suru",
  "planting_date": "2025-08-05", "variety": "Co 86032", "synthetic": true }
```
`timeseries/<id>.json` — real Sentinel-1 per-field means:
```json
{ "id": "F001", "source": "Sentinel-1 RTC (Microsoft Planetary Computer)",
  "points": [ { "date": "2025-08-10", "vv_db": -9.8, "vh_db": -16.2, "ratio_db": -6.4,
                "orbit": "descending", "n_pixels": 85 } ] }
```
`brix/<id>.json` — refractometer readings (synthetic for now):
```json
{ "id": "F001", "synthetic": true, "cutting_level_brix": 18.0,
  "readings": [ { "date": "2026-10-02", "brix": 16.4 } ] }
```
`predictions.json` — one entry per field, sorted by `rank`:
```json
{ "generated_at": "2026-12-10T12:00:00Z", "model": "…", "as_of": "2026-12-10",
  "fields": [ { "id": "F001", "rank": 1, "ripe_week_start": "2026-12-14",
     "p10": "2026-12-07", "p50": "2026-12-16", "p90": "2026-12-30",
     "confidence": 0.72, "baseline_ripe_date": "2027-01-20",
     "status": "ripe|test_now|soon|growing", "reason": "short human sentence" } ] }
```
`metrics.json` — backtest of model vs planting-date baseline (within-±1-week rate, MAE in days),
with `"synthetic_labels": true` while labels are synthetic.

## Conventions
- Python: `uv` project in `pipeline/`, Python ≥3.11, `ruff` clean, entry point
  `uv run kapni build` (fetch → features → model → export). Cache downloads under
  `pipeline/.cache/` (git-ignored). Must run on a laptop without a GPU.
- Web: Next.js + TypeScript + Tailwind, MapLibre GL for the map (free basemap, e.g. Esri World
  Imagery tiles or OSM — no API key), Recharts or similar for charts. `npm run build` must pass.
- English UI with Marathi for farmer-facing SMS text.
- Keep READMEs short and factual. No emoji-heavy or marketing copy.
- Commit nothing secret. No API keys are required for this milestone.
