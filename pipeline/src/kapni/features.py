"""Radar time-series features (all computed only from acquisitions on/before ``as_of``)."""

from __future__ import annotations

import datetime as dt
from dataclasses import asdict, dataclass

import numpy as np

# A crop-start search window relative to "today" for the registration step.
START_SEARCH = (dt.date(2025, 5, 25), dt.date(2026, 4, 15))
MIN_RISE_DB = 2.5


def _smooth(y: np.ndarray) -> np.ndarray:
    """Rolling median (3) then rolling mean (3); robust to single-pass speckle spikes.

    Uses only neighbours that exist, so the last value depends only on the past.
    """
    n = len(y)
    if n < 3:
        return y.copy()
    med = np.array([np.median(y[max(i - 1, 0):min(i + 2, n)]) for i in range(n)])
    # trailing-weighted mean so the latest value never looks into the future
    out = np.array([np.mean(med[max(i - 2, 0):i + 1]) for i in range(n)])
    return out


def _series(points: list[dict], as_of: dt.date):
    pts = [p for p in points if dt.date.fromisoformat(p["date"]) <= as_of]
    d = np.array([dt.date.fromisoformat(p["date"]) for p in pts])
    vh = np.array([p["vh_db"] for p in pts], dtype=float)
    ratio = np.array([p["ratio_db"] for p in pts], dtype=float)
    return d, vh, ratio


def _slope_per_30d(d: np.ndarray, y: np.ndarray, n: int = 5) -> float:
    if len(y) < 3:
        return 0.0
    dd = np.array([(x - d[-n:][0]).days for x in d[-n:]], dtype=float)
    yy = y[-n:]
    if np.ptp(dd) == 0:
        return 0.0
    return float(np.polyfit(dd, yy, 1)[0] * 30.0)


def detect_crop_start(points: list[dict], window=START_SEARCH, as_of: dt.date | None = None):
    """Date of the lowest smoothed-VH pass in ``window`` that is followed by real growth.

    Growth = smoothed VH rising at least ``MIN_RISE_DB`` within 200 days. Returns
    (date, rise_db) or (None, 0.0).
    """
    d, vh, _ = _series(points, as_of or dt.date.max)
    if len(vh) < 8:
        return None, 0.0
    s = _smooth(vh)
    best = (None, 0.0, np.inf)
    for i in range(len(s)):
        if not (window[0] <= d[i] <= window[1]):
            continue
        later = [(j, s[j]) for j in range(i + 1, len(s)) if (d[j] - d[i]).days <= 200]
        if not later:
            continue
        rise = max(v for _, v in later) - s[i]
        # local minimum among neighbours
        lo = min(s[max(i - 2, 0):i + 3])
        if rise >= MIN_RISE_DB and s[i] <= lo + 1e-9 and s[i] < best[2]:
            best = (d[i], float(rise), s[i])
    return best[0], best[1]


@dataclass
class Features:
    age_days: int
    n_passes: int
    vh_now: float
    ratio_now: float
    vh_slope: float  # dB per 30 days over the last 5 passes
    ratio_slope: float
    vh_plateau: float  # 90th percentile of smoothed VH since planting
    plateau_passes: int  # consecutive recent passes within 0.75 dB of the plateau
    decline_db: float  # plateau minus current smoothed VH (positive = declining)
    closure_age: float  # days from planting until VH reached 90 % of its rise
    greenup_days: float  # days since the lowest VH pass near planting (detected green-up)
    harvested: bool  # last two passes far below plateau: probably already cut

    def to_dict(self) -> dict:
        return asdict(self)


def compute(points: list[dict], planting: dt.date, as_of: dt.date) -> Features:
    d, vh, ratio = _series(points, as_of)
    age = (as_of - planting).days
    keep = d >= planting - dt.timedelta(days=60)
    d, vh, ratio = d[keep], vh[keep], ratio[keep]
    if len(vh) < 3:
        return Features(age, len(vh), np.nan, np.nan, 0.0, 0.0, np.nan, 0, 0.0, np.nan,
                        np.nan, False)
    s = _smooth(vh)
    r = _smooth(ratio)
    # green-up: lowest smoothed VH within [planting-60d, planting+90d]
    near = np.array([(x - planting).days <= 90 for x in d])
    i_min = int(np.argmin(np.where(near, s, np.inf)))
    after = d >= d[i_min]
    plateau = float(np.percentile(s[after], 90))
    lo = float(s[i_min])
    thr = lo + 0.9 * (plateau - lo)
    closure = np.nan
    for x, v in zip(d[after], s[after]):
        if v >= thr:
            closure = float((x - planting).days)
            break
    passes = 0
    for v in s[::-1]:
        if v >= plateau - 0.75:
            passes += 1
        else:
            break
    harvested = bool(len(vh) >= 2 and np.all(vh[-2:] < plateau - 3.0))
    return Features(
        age_days=age,
        n_passes=len(vh),
        vh_now=float(s[-1]),
        ratio_now=float(r[-1]),
        vh_slope=_slope_per_30d(d, s),
        ratio_slope=_slope_per_30d(d, r),
        vh_plateau=plateau,
        plateau_passes=passes,
        decline_db=float(plateau - s[-1]),
        closure_age=closure,
        greenup_days=float((as_of - d[i_min]).days),
        harvested=harvested,
    )
