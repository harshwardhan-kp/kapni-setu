# KapniSetu

Sugarcane harvest-readiness ranking for cooperative sugar factories in Pune district (Baramati / Indapur / Daund belt), built by team **spark (eYIC#1461)** for **e-Yantra Innovation Challenge (eYIC) 2026–27** (EYICPS#8 — Crop maturity analysis).

Live dashboard: https://kapni-setu.vercel.app

## What it does

- Tracks each registered sugarcane field with cloud-penetrating satellite radar (Sentinel-1 C-band SAR now; NISAR L/S-band next) and factory refractometer (Brix) checks.
- Learns seasonal growth curves (**Adsali**, **Pre-seasonal**, **Suru**) and predicts the ripe week with an uncertainty interval (`p10–p90`) compared against the planting-date schedule.
- Provides factory cane officers with a ranked harvest board and map (`/`), field radar/Brix charts (`/field/[id]`), a printable daily refractometer test plan (`/test-next`), phone-first field registration (`/register`), and bilingual Marathi/English farmer SMS previews (`/sms`).

## Real vs synthetic data

- **Real:**
  - Sentinel-1 RTC backscatter (`VV`, `VH`, `VH/VV`, relative orbit 136 descending) from Microsoft Planetary Computer across 120 fields (65 passes per field).
  - Field locations chosen from ESA WorldCover cropland staying green in dry-season Sentinel-2 imagery, with village/taluka names from OpenStreetMap Nominatim.
- **Synthetic (labelled `synthetic: true` in data and UI):**
  - Field boundaries (approximate rectangles placed inside real green cropland) and registration metadata (farmer, planting date, season, variety).
  - Refractometer Brix readings and backtest labels (`synthetic_labels: true`).
- **Next (not yet implemented):** NISAR L/S-band ingestion (NASA ASF / ISRO Bhoonidhi), partner factory Brix & GPS boundary onboarding, and SMS gateway delivery.

## Backtest metrics (`synthetic labels`)

From `web/public/data/metrics.json` (`n = 120` fields, 5-fold leave-fields-out cross-validation, **synthetic labels**):

| Method | Within ±1 week | MAE (days) | 80% interval coverage |
| --- | --- | --- | --- |
| Quantile regression (Sentinel-1 + season/age) | 77.5% | 4.88 | 81.7% |
| Planting-date schedule baseline (Adsali 16.5m, Pre-seasonal 14.5m, Suru 12m) | 35.0% | 13.82 | — |

## Running locally

### Data pipeline (`pipeline/`)

Requires Python 3.12+ and [`uv`](https://docs.astral.sh/uv/):

```bash
cd pipeline
uv run kapni build
```

This fetches Sentinel-1 RTC time series, computes features, runs the 5-fold backtest, and writes the JSON/GeoJSON contract files into `web/public/data/`.

### Web dashboard (`web/`)

Requires Node.js 20+ (Vercel project root: `web/`):

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:3000`. To run checks:

```bash
cd web
npm run lint
npm run build
```
