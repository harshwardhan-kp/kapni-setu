# KapniSetu Pipeline

Python (`uv`) data pipeline for ranking sugarcane fields in the Baramati / Indapur / Daund belt of Pune district by predicted harvest readiness using Sentinel-1 SAR backscatter.

## Requirements

- Python 3.12+
- [`uv`](https://docs.astral.sh/uv/)
- Network access to Microsoft Planetary Computer STAC (`planetary-computer`, no account required) and OpenStreetMap Nominatim (first run only; results are cached under `pipeline/.cache/`).

## Quick start

Run the full pipeline end to end:

```bash
cd pipeline
uv run kapni build
```

Individual steps can also be run separately:

```bash
uv run kapni fields    # 1. Select sugarcane-like candidates (ESA WorldCover + dry-season Sentinel-2)
uv run kapni fetch     # 2. Fetch real Sentinel-1 RTC backscatter and register ~120 demo fields
uv run kapni features  # 3. Compute radar features and generate synthetic Brix readings
uv run kapni model     # 4. Run 5-fold leave-fields-out backtest and write ranked predictions
uv run kapni export    # 5. Sync contract JSON files to web/public/data/ and print summary
```

Pass `--force` to `build`, `fields`, or `fetch` to ignore cached `.cache/` responses.

## Synthetic vs real data

- **Real:** Sentinel-1 RTC (`sentinel-1-rtc`) VV/VH backscatter time series, ESA WorldCover cropland mask (`esa-worldcover`), dry-season Sentinel-2 NDVI mask (`sentinel-2-l2a`), and OpenStreetMap Nominatim village/taluka names.
- **Synthetic:** Field boundaries (approximate rectangles placed inside real green cropland), planting dates/seasons/varieties (`synthetic: true`), and refractometer Brix readings (`synthetic: true`) plus backtest labels (`synthetic_labels: true`).
- **Next (not yet ingested):** NISAR L-band (NASA ASF) and S-band (ISRO Bhoonidhi).

## Development & tests

```bash
cd pipeline
uv run ruff check src tests
uv run pytest
```
