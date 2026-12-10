"""Small, tested pieces of math used across the pipeline."""

from __future__ import annotations

import datetime as dt
import math

import numpy as np

from .config import CUTTING_LEVEL_BRIX, SEASON_MONTHS

DAYS_PER_MONTH = 365.25 / 12


def linear_to_db(x):
    """Power (linear) to decibels. Non-positive values become NaN."""
    arr = np.asarray(x, dtype="float64")
    with np.errstate(divide="ignore", invalid="ignore"):
        out = np.where(arr > 0, 10.0 * np.log10(arr), np.nan)
    return out if out.ndim else float(out)


def db_to_linear(x):
    arr = np.asarray(x, dtype="float64")
    out = np.power(10.0, arr / 10.0)
    return out if out.ndim else float(out)


def mean_db(linear_values) -> float:
    """Average backscatter correctly: mean in linear power, then convert to dB."""
    v = np.asarray(linear_values, dtype="float64")
    v = v[np.isfinite(v) & (v > 0)]
    if v.size == 0:
        return float("nan")
    return float(10.0 * np.log10(v.mean()))


def baseline_age_days(season: str) -> int:
    """Crop age at which the planting-date schedule says a field is ready."""
    return round(SEASON_MONTHS[season] * DAYS_PER_MONTH)


def baseline_ripe_date(planting_date: dt.date, season: str) -> dt.date:
    return planting_date + dt.timedelta(days=baseline_age_days(season))


# --- Brix maturity curve -------------------------------------------------
# B(age) = b_min + (b_max - b_min) / (1 + exp(-(age - a50) / scale))
# We parameterise by the age at which B crosses the cutting level, which is
# the quantity we actually care about.

BRIX_MIN = 12.0
BRIX_MAX = 22.5
BRIX_SCALE_DAYS = 28.0


def _a50_from_crossing(cross_age: float, b_min: float, b_max: float, scale: float,
                       level: float = CUTTING_LEVEL_BRIX) -> float:
    # Solve level = b_min + (b_max-b_min)/(1+exp(-(c-a50)/s)) for a50.
    frac = (level - b_min) / (b_max - b_min)
    return cross_age - scale * math.log(frac / (1.0 - frac))


def brix_curve(age_days, cross_age: float, b_min: float = BRIX_MIN, b_max: float = BRIX_MAX,
               scale: float = BRIX_SCALE_DAYS):
    """Logistic Brix curve that reaches the cutting level exactly at ``cross_age``."""
    a50 = _a50_from_crossing(cross_age, b_min, b_max, scale)
    age = np.asarray(age_days, dtype="float64")
    return b_min + (b_max - b_min) / (1.0 + np.exp(-(age - a50) / scale))


def crossing_date(dates, values, level: float = CUTTING_LEVEL_BRIX) -> dt.date | None:
    """First date a sampled series reaches ``level``, linearly interpolated.

    Returns None if the series never reaches the level. If the first sample is
    already at/above the level, that first date is returned.
    """
    pairs = sorted(zip(dates, values))
    prev = None
    for d, v in pairs:
        if v >= level:
            if prev is None:
                return d
            d0, v0 = prev
            if v == v0:
                return d
            frac = (level - v0) / (v - v0)
            return d0 + dt.timedelta(days=round(frac * (d - d0).days))
        prev = (d, v)
    return None


def week_start(d: dt.date) -> dt.date:
    """Monday of the ISO week containing ``d``."""
    return d - dt.timedelta(days=d.weekday())
