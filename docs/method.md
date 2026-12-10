# KapniSetu Methodology

KapniSetu ranks sugarcane fields in the Baramati–Indapur–Daund belt of Pune district by harvest readiness so cooperative sugar factories can schedule harvesting toward the ripest cane first instead of relying solely on planting dates.

## 1. Data Sources & What Is Real vs Synthetic

Because we do not yet have field boundaries or refractometer (Brix) logs from a partner sugar factory, this prototype separates **real satellite observations** from **synthetic ground-truth and registration labels**. Every synthetic dataset and field carries `"synthetic": true` (or `"synthetic_labels": true` in metrics).

| Layer | Status | Source & Details |
| :--- | :--- | :--- |
| Field locations & dry-season greenness | **Real satellite masks**, approximate rectangles | ESA WorldCover 2021 (`esa-worldcover`, 10 m cropland class 40) intersected with Sentinel-2 L2A (`sentinel-2-l2a`, Apr–May 2026, cloud-masked via SCL with the Processing Baseline >= 04.00 `+1000` BOA offset removed). Pixels whose 25th-percentile dry-season NDVI exceeds 0.50 are mostly perennial irrigated sugarcane. Axis-aligned 0.5–1.7 ha rectangles are placed inside uniform green cropland across 18 clusters (`synthetic: true`). |
| Village & taluka names | **Real** | OpenStreetMap Nominatim reverse geocoding at each cluster and field centre. |
| Radar backscatter time series | **Real** | Sentinel-1 Radiometrically Terrain Corrected (`sentinel-1-rtc`, C-band VV and VH gamma-nought at 10 m, Microsoft Planetary Computer), from 2024-06-01 to 2026-11-24 on a single consistent descending relative orbit (orbit 136). Field averages are computed in linear power (dropping a 1-pixel inner border and invalid pixels) and converted to decibels (dB). |
| Registration metadata | **Synthetic** | Season (`Adsali`, `Pre-seasonal`, `Suru`), planting date (jittered around the real radar green-up minimum), and variety (`Co 86032`, `CoM 0265`, `VSI 08005`, `Co 92005`, `MS 10001`). |
| Refractometer readings (`°Brix`) | **Synthetic** | Simulated from a logistic maturity curve crossing 18.0 °Brix, sampled at factory-like intervals (10–21 days starting ~2 months before scheduled maturity, none after 2026-12-10), with `±0.35 °Brix` measurement noise. |

## 2. Radar Features & Maturity Model

### Physical intuition
Synthetic Aperture Radar (C-band SAR) penetrates monsoon clouds where optical satellites are blind. As sugarcane grows from emergence to full canopy closure, volume scattering in the canopy increases cross-polarized backscatter (`VH`, typically rising by >= 2.5 dB) and raises the `VH/VV` ratio. Once the canopy closes, `VH` plateaus and often levels off or dips slightly as the cane lodges and dries down before harvest.

### Features extracted (causal up to `as_of`)
For each registered field, we apply a causal trailing smoother (3-point median followed by 3-point trailing mean) to `VH` and `VH/VV` up to `as_of` and compute:
- **Crop age & season:** `age_days`, one-hot season indicators (`Adsali`, `Pre-seasonal`, `Suru`), and `n_passes`.
- **Current backscatter & recent trend:** trailing smoothed `vh_now`, `ratio_now`, and linear slopes (`dB / 30 days`) over the last 5 acquisitions (`vh_slope`, `ratio_slope`).
- **Canopy development & plateau:** `vh_plateau` (90th percentile of smoothed `VH` since planting), `plateau_passes` (consecutive recent passes within 0.75 dB of plateau), `decline_db` (`vh_plateau - vh_now`), `greenup_days` (days since the lowest `VH` near planting), and `closure_age` (days from planting until `VH` reaches 90% of its rise).

### Model & uncertainty intervals
Radar backscatter reflects canopy structure and moisture rather than sugar concentration directly. Instead of predicting absolute sugar from scratch, the model predicts the **residual offset in days** relative to the factory's planting-date schedule (`Adsali`: 16.5 months, `Pre-seasonal`: 14.5 months, `Suru`: 12.0 months).

We train three **L1-regularized Linear Quantile Regressors** (`QuantileRegressor`, `alpha = 0.10, 0.50, 0.90`, with median imputation, standard scaling, and a fold-safe season-centered canopy-closure timing feature). Adding the predicted quantile offsets to each field's baseline schedule date yields `p10`, `p50`, and `p90` maturity dates (sorted to prevent quantile crossing). Operational status is assigned as:
- `ripe`: `p50 <= today`
- `test_now`: `p10 <= today + 14 days` (priority field for hand refractometer verification)
- `soon`: `p50 <= today + 45 days`
- `growing`: otherwise

Fields are ranked earliest-first by `(p50, p10)`, with an uncertainty-derived `confidence` score and a plain-English `reason` summarizing the dominant radar signal.

## 3. Evaluation

We evaluate the model via **5-fold leave-fields-out cross-validation** stratified by season (`metrics.json`, marked `"synthetic_labels": true`). Every held-out field is predicted without using its own Brix label, and compared against the planting-date schedule baseline on:
- **±1-week hit rate:** fraction of fields whose predicted `p50` falls within `±7 days` of the target 18 °Brix crossing date.
- **MAE (days):** mean absolute error in days between predicted `p50` and the crossing date.
- **80% interval coverage:** fraction of held-out fields whose crossing date falls inside `[p10, p90]`.

## 4. Limitations

1. **Synthetic labels:** The backtest demonstrates that the pipeline extracts real canopy-timing signals from Sentinel-1 and combines them with registration metadata, **not** true sugar accuracy. Real Brix calibration from a cooperative factory is required to validate the link between C-band canopy timing and sucrose accumulation.
2. **C-band saturation:** At ~5.4 GHz (5.6 cm wavelength), Sentinel-1 C-band saturates in dense, tall sugarcane (>3–4 m) after canopy closure, making late-stage ripening differences subtle and sensitive to moisture/lodging events.
3. **Rectangular proxy polygons:** Demo fields are regular rectangles inside dry-season green cropland rather than surveyed cadastre parcels; small mixed-pixel effects can remain near bunds.

## 5. Next: Adding NISAR (L-Band and S-Band)

NISAR provides dual-frequency polarimetric SAR on a 12-day repeat cycle that directly addresses C-band saturation:
- **L-band (24 cm wavelength, via NASA Earthdata / ASF):** penetrates deep into heavy sugarcane stalks and biomass, tracking stalk volume and moisture dry-down well past the canopy-closure stage where C-band flattens out.
- **S-band (9.4 cm wavelength, via ISRO Bhoonidhi):** bridges the canopy-sensitivity gap between C-band and L-band.

Because `kapni` operates on per-field date-indexed backscatter tables (`timeseries/<id>.json`), NISAR will plug in as additional sensor tracks in `s1.py` / `sar.py` (joining Sentinel-1 C-band with ASF L-band and Bhoonidhi S-band radiometrically terrain-corrected backscatter per field polygon) and extend `features.py` with L-band `HV/HH` ratio and late-stage dry-down slopes.
