"""Unit tests for core KapniSetu pipeline math and rules."""

from __future__ import annotations

import datetime as dt
import math

import numpy as np

from kapni.config import CUTTING_LEVEL_BRIX
from kapni.mathutil import (
    baseline_age_days,
    baseline_ripe_date,
    brix_curve,
    crossing_date,
    db_to_linear,
    linear_to_db,
    mean_db,
    week_start,
)
from kapni.model import _status_for
from kapni.register import season_for


def test_db_conversions_and_linear_averaging():
    assert math.isclose(linear_to_db(0.1), -10.0, rel_tol=1e-9)
    assert math.isclose(db_to_linear(-10.0), 0.1, rel_tol=1e-9)
    assert math.isnan(linear_to_db(0.0))
    assert math.isnan(linear_to_db(-0.5))

    # Mean in linear power differs from mean of dB values:
    # mean(0.01, 1.0) = 0.505 -> -2.967 dB (NOT mean(-20, 0) = -10 dB).
    vals = [0.01, 1.0, float("nan"), -1.0, 0.0]
    m = mean_db(vals)
    assert math.isclose(m, 10.0 * math.log10(0.505), rel_tol=1e-6)
    assert math.isnan(mean_db([float("nan"), 0.0, -2.0]))


def test_brix_curve_hits_cutting_level_at_cross_age():
    cross = 480.0
    val = float(brix_curve(cross, cross_age=cross))
    assert math.isclose(val, CUTTING_LEVEL_BRIX, abs_tol=1e-6)
    # Monotonically increasing with crop age
    early, mid, late = brix_curve([360, 480, 560], cross_age=cross)
    assert early < mid < late


def test_label_crossing_date_linear_interpolation():
    dates = [dt.date(2026, 11, 1), dt.date(2026, 11, 11), dt.date(2026, 11, 21)]
    values = [16.0, 17.0, 19.0]  # crosses 18.0 halfway between Nov 11 and Nov 21 -> Nov 16
    assert crossing_date(dates, values, level=18.0) == dt.date(2026, 11, 16)

    # Already above level on first sample
    assert crossing_date(dates, [18.5, 19.0, 19.5], level=18.0) == dt.date(2026, 11, 1)

    # Never reaches level
    assert crossing_date(dates, [15.0, 16.5, 17.8], level=18.0) is None


def test_baseline_schedule_and_season_mapping():
    assert baseline_age_days("Suru") == 365
    assert baseline_age_days("Pre-seasonal") == 441
    assert baseline_age_days("Adsali") == 502

    p = dt.date(2025, 8, 1)
    assert season_for(p) == "Adsali"
    assert baseline_ripe_date(p, "Adsali") == p + dt.timedelta(days=502)
    assert season_for(dt.date(2025, 11, 10)) == "Pre-seasonal"
    assert season_for(dt.date(2026, 2, 1)) == "Suru"


def test_week_start_and_status_rules():
    today = dt.date(2026, 12, 10)  # Thursday
    assert week_start(today) == dt.date(2026, 12, 7)

    assert _status_for(dt.date(2026, 12, 1), dt.date(2026, 12, 10), today) == "ripe"
    assert _status_for(dt.date(2026, 12, 20), dt.date(2027, 1, 5), today) == "test_now"
    assert _status_for(dt.date(2026, 12, 28), dt.date(2027, 1, 15), today) == "soon"
    assert _status_for(dt.date(2027, 1, 20), dt.date(2027, 2, 10), today) == "growing"


def test_numpy_db_array():
    arr = linear_to_db(np.array([0.1, 1.0]))
    assert np.allclose(arr, [-10.0, 0.0])
