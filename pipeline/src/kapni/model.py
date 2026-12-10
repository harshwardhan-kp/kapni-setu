"""Step 4: Predict maturity window (p10/p50/p90) and run leave-fields-out backtest."""

from __future__ import annotations

import collections
import datetime as dt
import json
import logging

import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.linear_model import QuantileRegressor
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from . import features
from .config import DATA_DIR, SEASONS, SEED, TODAY
from .mathutil import baseline_age_days, baseline_ripe_date, week_start

log = logging.getLogger(__name__)

FEATURES_PATH = DATA_DIR / "features.json"

FEATURE_COLS = [
    "is_adsali",
    "is_preseasonal",
    "is_suru",
    "age_days",
    "n_passes",
    "vh_now",
    "ratio_now",
    "vh_slope",
    "ratio_slope",
    "vh_plateau",
    "plateau_passes",
    "decline_db",
    "closure_age",
    "greenup_days",
]

QUANTILES = (0.1, 0.5, 0.9)
MODEL_NAME = "Quantile regression (Sentinel-1 + season/age)"


def _row_dict(props: dict, ft: features.Features) -> dict:
    d = ft.to_dict()
    season = props["season"]
    d["is_adsali"] = 1.0 if season == "Adsali" else 0.0
    d["is_preseasonal"] = 1.0 if season == "Pre-seasonal" else 0.0
    d["is_suru"] = 1.0 if season == "Suru" else 0.0
    return {k: (float(d[k]) if d[k] is not None else np.nan) for k in FEATURE_COLS}


def build_feature_table(fields: list[dict], series_by_id: dict[str, list[dict]],
                        as_of: dt.date = TODAY) -> tuple[list[dict], dict[str, features.Features]]:
    """Compute radar features for every registered field as of ``as_of``."""
    ft_by_id: dict[str, features.Features] = {}
    rows: list[dict] = []
    for f in fields:
        p = f["properties"]
        fid = p["id"]
        planting = dt.date.fromisoformat(p["planting_date"])
        ft = features.compute(series_by_id.get(fid, []), planting, as_of)
        ft_by_id[fid] = ft
        rows.append({"id": fid, "season": p["season"], "planting_date": p["planting_date"],
                     **_row_dict(p, ft)})
    return rows, ft_by_id


def season_closure_medians(fields: list[dict],
                           ft_by_id: dict[str, features.Features]) -> dict[str, float]:
    """Median canopy-closure age per season (used for canopy timing anomaly & explanations)."""
    by_season: dict[str, list[float]] = collections.defaultdict(list)
    for f in fields:
        p = f["properties"]
        ca = ft_by_id[p["id"]].closure_age
        if np.isfinite(ca):
            by_season[p["season"]].append(float(ca))
    meds = {}
    all_vals = [v for vs in by_season.values() for v in vs]
    global_med = float(np.median(all_vals)) if all_vals else 160.0
    for s in SEASONS:
        meds[s] = float(np.median(by_season[s])) if by_season[s] else global_med
    return meds


def canopy_anomalies(fields: list[dict], ft_by_id: dict[str, features.Features]) -> dict[str, float]:
    """Days earlier (negative) or later (positive) than season median canopy closure."""
    meds = season_closure_medians(fields, ft_by_id)
    out: dict[str, float] = {}
    for f in fields:
        p = f["properties"]
        fid = p["id"]
        ca = ft_by_id[fid].closure_age
        out[fid] = float(ca - meds[p["season"]]) if np.isfinite(ca) else 0.0
    return out


def _make_quantile_model(alpha: float) -> Pipeline:
    return Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
        ("qr", QuantileRegressor(quantile=alpha, alpha=0.05)),
    ])


def _fold_closure_anom(ft_rows: list[dict], seasons: np.ndarray,
                       train_idx: np.ndarray) -> np.ndarray:
    """Season-centered closure timing anomaly computed strictly from ``train_idx``."""
    all_ca = [ft_rows[i]["closure_age"] for i in train_idx if np.isfinite(ft_rows[i]["closure_age"])]
    gmed = float(np.median(all_ca)) if all_ca else 60.0
    meds = {}
    for s in SEASONS:
        vals = [ft_rows[i]["closure_age"] for i in train_idx
                if seasons[i] == s and np.isfinite(ft_rows[i]["closure_age"])]
        meds[s] = float(np.median(vals)) if vals else gmed
    out = np.zeros(len(ft_rows), dtype=float)
    for i, r in enumerate(ft_rows):
        ca = r["closure_age"]
        out[i] = float(np.clip(ca - meds[seasons[i]], -60.0, 60.0)) if np.isfinite(ca) else 0.0
    return out


def _fit_predict_quantiles(X_train: np.ndarray, y_train: np.ndarray,
                           X_pred: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    preds = []
    for q in QUANTILES:
        m = _make_quantile_model(q)
        m.fit(X_train, y_train)
        preds.append(m.predict(X_pred))
    stacked = np.sort(np.vstack(preds), axis=0)  # enforce p10 <= p50 <= p90
    return stacked[0], stacked[1], stacked[2]


def _status_for(p10: dt.date, p50: dt.date, today: dt.date) -> str:
    if p50 <= today:
        return "ripe"
    if p10 <= today + dt.timedelta(days=14):
        return "test_now"
    if p50 <= today + dt.timedelta(days=45):
        return "soon"
    return "growing"


def _explain(props: dict, ft: features.Features, season_med_closure: float) -> str:
    months = max(1, round(ft.age_days / 30.44))
    season = props["season"]
    if ft.n_passes < 3 or not np.isfinite(ft.vh_now):
        clause = "Limited recent radar passes; using planting schedule prior"
    elif np.isfinite(ft.decline_db) and ft.decline_db >= 0.8 and ft.vh_slope < -0.2:
        clause = f"Radar cross-pol is declining (-{ft.decline_db:.1f} dB from peak)"
    elif ft.plateau_passes >= 3:
        clause = f"Radar cross-pol has plateaued for {ft.plateau_passes} passes"
    elif ft.vh_slope >= 0.4:
        clause = f"Radar cross-pol is still rising (+{ft.vh_slope:.1f} dB/30d)"
    elif np.isfinite(ft.closure_age):
        anom = ft.closure_age - season_med_closure
        if anom <= -10:
            clause = f"Canopy closed {abs(round(anom))} days earlier than {season} median"
        elif anom >= 10:
            clause = f"Canopy closed {round(anom)} days later than {season} median"
        else:
            clause = f"Canopy growth tracks {season} norm (VH {ft.vh_now:.1f} dB)"
    else:
        clause = f"Radar cross-pol is at {ft.vh_now:.1f} dB"
    return f"{clause}; {season}, {months} months old."


def _score(errors_days: list[float]) -> dict:
    arr = np.abs(np.asarray(errors_days, dtype=float))
    return {
        "within_1_week_rate": round(float(np.mean(arr <= 7.0)), 4),
        "mae_days": round(float(np.mean(arr)), 2),
    }


def run_backtest_and_predict(
    fields: list[dict],
    ft_rows: list[dict],
    ft_by_id: dict[str, features.Features],
    labels: dict[str, dict],
    as_of: dt.date = TODAY,
) -> tuple[dict, dict]:
    """Run 5-fold leave-fields-out CV and produce metrics.json + predictions.json."""
    X = np.array([[r[c] for c in FEATURE_COLS] for r in ft_rows], dtype=float)
    seasons = np.array([f["properties"]["season"] for f in fields])
    # Target is days earlier/later than the planting-date schedule.
    y_offset = np.array([
        labels[f["properties"]["id"]]["ripe_age_days"] - baseline_age_days(f["properties"]["season"])
        for f in fields
    ], dtype=float)

    n = len(fields)
    oof_p10 = np.zeros(n, dtype=float)
    oof_p50 = np.zeros(n, dtype=float)
    oof_p90 = np.zeros(n, dtype=float)

    # Stratify by season so every fold sees all three seasons when possible.
    min_season_count = min(collections.Counter(seasons).values())
    n_splits = min(5, max(2, min_season_count))
    cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=SEED)
    for tr, te in cv.split(X, seasons):
        canom = _fold_closure_anom(ft_rows, seasons, tr)
        X_aug = np.column_stack([X, canom])
        p10, p50, p90 = _fit_predict_quantiles(X_aug[tr], y_offset[tr], X_aug[te])
        oof_p10[te] = p10
        oof_p50[te] = p50
        oof_p90[te] = p90

    # Score held-out predictions vs planting-date baseline.
    model_errs, base_errs, covered = [], [], []
    by_season_m: dict[str, list[float]] = collections.defaultdict(list)
    by_season_b: dict[str, list[float]] = collections.defaultdict(list)

    for i, f in enumerate(fields):
        p = f["properties"]
        fid = p["id"]
        planting = dt.date.fromisoformat(p["planting_date"])
        b_date = baseline_ripe_date(planting, p["season"])
        true_date = dt.date.fromisoformat(labels[fid]["ripe_date"])
        pred_10 = b_date + dt.timedelta(days=round(oof_p10[i]))
        pred_50 = b_date + dt.timedelta(days=round(oof_p50[i]))
        pred_90 = b_date + dt.timedelta(days=round(oof_p90[i]))

        m_err = (pred_50 - true_date).days
        b_err = (b_date - true_date).days
        model_errs.append(m_err)
        base_errs.append(b_err)
        covered.append(pred_10 <= true_date <= pred_90)
        by_season_m[p["season"]].append(m_err)
        by_season_b[p["season"]].append(b_err)

    now_iso = dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
    m_score = _score(model_errs)
    b_score = _score(base_errs)
    metrics = {
        "generated_at": now_iso,
        "as_of": as_of.isoformat(),
        "synthetic_labels": True,
        "evaluation": f"{n_splits}-fold leave-fields-out cross-validation",
        "n_fields": n,
        "within_days_threshold": 7,
        "model": {
            "name": MODEL_NAME,
            **m_score,
            "interval_coverage_80": round(float(np.mean(covered)), 4),
        },
        "baseline": {
            "name": "Planting-date schedule (Adsali 16.5m, Pre-seasonal 14.5m, Suru 12m)",
            **b_score,
        },
        "by_season": {
            s: {
                "n": len(by_season_m[s]),
                "model_within_1_week_rate": _score(by_season_m[s])["within_1_week_rate"],
                "model_mae_days": _score(by_season_m[s])["mae_days"],
                "baseline_within_1_week_rate": _score(by_season_b[s])["within_1_week_rate"],
                "baseline_mae_days": _score(by_season_b[s])["mae_days"],
            }
            for s in SEASONS if by_season_m[s]
        },
    }

    # For the operational demo predictions, use out-of-fold predictions so no field's
    # synthetic label leaks into its own forecast (and numbers match the backtest).
    meds = season_closure_medians(fields, ft_by_id)
    entries = []
    for i, f in enumerate(fields):
        p = f["properties"]
        fid = p["id"]
        planting = dt.date.fromisoformat(p["planting_date"])
        b_date = baseline_ripe_date(planting, p["season"])
        d10 = b_date + dt.timedelta(days=round(oof_p10[i]))
        d50 = b_date + dt.timedelta(days=round(oof_p50[i]))
        d90 = b_date + dt.timedelta(days=round(oof_p90[i]))
        spread = max(1, (d90 - d10).days)
        conf = round(float(np.clip(1.0 - spread / 60.0, 0.25, 0.95)), 2)
        entries.append({
            "id": fid,
            "rank": 0,  # filled after sorting
            "ripe_week_start": week_start(d50).isoformat(),
            "p10": d10.isoformat(),
            "p50": d50.isoformat(),
            "p90": d90.isoformat(),
            "confidence": conf,
            "baseline_ripe_date": b_date.isoformat(),
            "status": _status_for(d10, d50, as_of),
            "reason": _explain(p, ft_by_id[fid], meds[p["season"]]),
        })

    entries.sort(key=lambda e: (e["p50"], e["p10"], e["id"]))
    for rank, e in enumerate(entries, 1):
        e["rank"] = rank

    predictions = {
        "generated_at": now_iso,
        "model": MODEL_NAME,
        "as_of": as_of.isoformat(),
        "fields": entries,
    }
    log.info("backtest: model ±1w=%.1f%% MAE=%.1fd vs baseline ±1w=%.1f%% MAE=%.1fd",
             100 * metrics["model"]["within_1_week_rate"], metrics["model"]["mae_days"],
             100 * metrics["baseline"]["within_1_week_rate"], metrics["baseline"]["mae_days"])
    return predictions, metrics


def write_features(ft_rows: list[dict]) -> None:
    clean = [
        {k: (None if isinstance(v, float) and not np.isfinite(v) else
             (round(v, 4) if isinstance(v, float) else v))
         for k, v in r.items()}
        for r in ft_rows
    ]
    FEATURES_PATH.write_text(json.dumps({"as_of": TODAY.isoformat(), "fields": clean}, indent=1))
