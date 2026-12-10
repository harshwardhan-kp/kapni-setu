"""Shared constants and paths for the KapniSetu pipeline."""

from __future__ import annotations

import datetime as dt
import os
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parents[2]
REPO_DIR = PIPELINE_DIR.parent
CACHE_DIR = PIPELINE_DIR / ".cache"
DATA_DIR = REPO_DIR / "data"
WEB_DATA_DIR = REPO_DIR / "web" / "public" / "data"

# "Today" for the demo. Override with KAPNI_TODAY=YYYY-MM-DD.
TODAY = dt.date.fromisoformat(os.environ.get("KAPNI_TODAY", "2026-12-10"))

# Radar archive window.
S1_START = dt.date(2024, 6, 1)

# Sugar belt in the south-east of Pune district (Baramati, Indapur, Daund talukas).
# lon_min, lat_min, lon_max, lat_max (WGS84)
BELT_BBOX = (74.30, 17.98, 75.15, 18.62)
TARGET_TALUKAS = ("Baramati", "Indapur", "Daund")

# Everything in this belt sits inside UTM zone 43N.
UTM_EPSG = 32643

STAC_URL = "https://planetarycomputer.microsoft.com/api/stac/v1"

CUTTING_LEVEL_BRIX = 18.0

# Planting-date schedule used by factories today (the baseline), in months.
SEASON_MONTHS = {"Adsali": 16.5, "Pre-seasonal": 14.5, "Suru": 12.0}
SEASONS = tuple(SEASON_MONTHS)

# Common varieties in the Pune belt, with an assumed maturity shift in days
# (early / mid / late). Used only by the synthetic label generator and as a
# registration attribute the model may use.
VARIETIES = {
    "Co 86032": 0,
    "CoM 0265": 6,
    "VSI 08005": -4,
    "Co 92005": -7,
    "MS 10001": 2,
}

SEED = 1461  # team number, keeps synthetic parts reproducible

USER_AGENT = "kapni-setu-pipeline/0.1 (eYIC 2026 demo; contact via github)"


def ensure_dirs() -> None:
    for d in (CACHE_DIR, DATA_DIR, WEB_DATA_DIR, WEB_DATA_DIR / "timeseries", WEB_DATA_DIR / "brix"):
        d.mkdir(parents=True, exist_ok=True)
