"""Step 3: SYNTHETIC refractometer (Brix) readings.

We do not yet have a partner factory's readings, so labels are simulated. Every output is
marked ``"synthetic": true``. The generator is deliberately simple and documented:

* each field has a true "ripe age" (days from planting until juice Brix reaches the
  cutting level of 18 degrees):
      ripe_age = schedule_age(season)                 # 16.5 / 14.5 / 12 months
               + variety_shift                        # early / mid / late variety
               + 0.6 * canopy_timing_anomaly          # ASSUMPTION, see below
               + management_noise ~ N(0, 10 days)
  ``canopy_timing_anomaly`` is how many days later (or earlier) than its season's median
  the field's real Sentinel-1 VH reached 90 % of its rise. The assumption that slower
  canopy development means later ripening is plausible agronomy but unverified; it is the
  only link between the real radar and the synthetic labels and must be tested against
  real factory readings.
* Brix follows a logistic curve in crop age that crosses 18 at ``ripe_age``; the floor and
  ceiling vary a little per field; readings get +-0.35 Brix measurement noise.
* Sampling mimics factory practice: the first test about two months before the date the
  planting schedule expects, then every 10-21 days, stopping once two readings reach the
  cutting level. No reading is ever dated after "today".
"""

from __future__ import annotations

import datetime as dt
import json

import numpy as np

from .config import CUTTING_LEVEL_BRIX, DATA_DIR, SEED, TODAY, VARIETIES
from .mathutil import BRIX_MAX, BRIX_MIN, baseline_age_days, brix_curve

LABELS_PATH = DATA_DIR / "labels_synthetic.json"
CANOPY_LINK = 0.6
MANAGEMENT_SD = 5.0
MEAS_SD = 0.35


def generate(fields: list[dict], canopy_anomaly: dict[str, float]) -> tuple[dict, dict]:
    """Return ({id: brix json}, {id: label info}) for all fields."""
    rng = np.random.default_rng(SEED + 3)
    brix_out, labels = {}, {}
    for f in fields:
        p = f["properties"]
        fid = p["id"]
        planting = dt.date.fromisoformat(p["planting_date"])
        anom = float(np.clip(canopy_anomaly.get(fid, 0.0) or 0.0, -60, 60))
        ripe_age = (baseline_age_days(p["season"]) + VARIETIES[p["variety"]]
                    + CANOPY_LINK * anom + rng.normal(0, MANAGEMENT_SD))
        ripe_age = round(ripe_age)
        b_min = BRIX_MIN + rng.normal(0, 0.5)
        b_max = max(BRIX_MAX + rng.normal(0, 0.4), CUTTING_LEVEL_BRIX + 1.5)

        expected = planting + dt.timedelta(days=baseline_age_days(p["season"]))
        t = expected - dt.timedelta(days=int(rng.integers(50, 71)))
        readings, above = [], 0
        while t <= TODAY and above < 2 and t <= expected + dt.timedelta(days=90):
            age = (t - planting).days
            b = float(brix_curve(age, ripe_age, b_min, b_max)) + rng.normal(0, MEAS_SD)
            b = round(b, 1)
            readings.append({"date": t.isoformat(), "brix": b})
            above += b >= CUTTING_LEVEL_BRIX
            t += dt.timedelta(days=int(rng.integers(10, 22)))
        brix_out[fid] = {"id": fid, "synthetic": True, "cutting_level_brix": CUTTING_LEVEL_BRIX,
                         "readings": readings}
        labels[fid] = {
            "ripe_age_days": ripe_age,
            "ripe_date": (planting + dt.timedelta(days=ripe_age)).isoformat(),
            "canopy_anomaly_days": round(anom, 1),
            "b_min": round(b_min, 2), "b_max": round(b_max, 2),
        }
    return brix_out, labels


def write_labels(labels: dict) -> None:
    LABELS_PATH.write_text(json.dumps({
        "synthetic": True,
        "note": "Synthetic ground truth used only to generate Brix readings and to score the "
                "backtest. Not measured. See docs/method.md.",
        "generator": {"canopy_link": CANOPY_LINK, "management_sd_days": MANAGEMENT_SD,
                      "measurement_sd_brix": MEAS_SD, "seed": SEED + 3},
        "fields": labels,
    }, indent=1))
