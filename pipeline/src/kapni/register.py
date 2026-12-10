"""Step 2b: pick the final demo fields and give them SYNTHETIC registration details.

A candidate is kept only if its *real* Sentinel-1 history looks like a standing cane crop:
  * a clear crop start (lowest VH pass followed by >= 2.5 dB of growth) between late May
    2025 and mid April 2026 - i.e. planted or ratooned for the 2026-27 crushing season;
  * a dense canopy (VH plateau above -17 dB);
  * not already cut (the last two passes are not far below the plateau).

Registration details are synthetic but kept consistent with the radar: planting date = the
detected crop start plus a few days of jitter; season follows from the planting month;
variety is drawn from varieties common in the Pune belt. Village and taluka names come from
OpenStreetMap reverse geocoding of the field centre.
"""

from __future__ import annotations

import collections
import datetime as dt
import json
import logging
import math

import numpy as np

from . import features, geo
from .config import DATA_DIR, SEED, TARGET_TALUKAS, TODAY, VARIETIES, WEB_DATA_DIR

log = logging.getLogger(__name__)

N_FIELDS = 120
MIN_PASSES = 40
MIN_PLATEAU_DB = -17.0
VARIETY_WEIGHTS = {"Co 86032": 0.40, "CoM 0265": 0.25, "VSI 08005": 0.15, "Co 92005": 0.10,
                   "MS 10001": 0.10}


def season_for(planting: dt.date) -> str:
    if planting.month in (5, 6, 7, 8, 9):
        return "Adsali"
    if planting.month in (10, 11, 12):
        return "Pre-seasonal"
    return "Suru"


def _screen(cands: dict, series: dict) -> list[dict]:
    kept = []
    reasons = collections.Counter()
    for f in cands["features"]:
        cid = f["properties"]["cid"]
        pts = series.get(cid, [])
        if len(pts) < MIN_PASSES:
            reasons["too few radar passes"] += 1
            continue
        start, rise = features.detect_crop_start(pts, as_of=TODAY)
        if start is None:
            reasons["no crop start in window"] += 1
            continue
        ft = features.compute(pts, start, TODAY)
        if ft.harvested:
            reasons["already cut"] += 1
            continue
        if not (ft.vh_plateau >= MIN_PLATEAU_DB):
            reasons["sparse canopy"] += 1
            continue
        kept.append({"feature": f, "start": start, "rise": rise, "n": len(pts)})
    log.info("radar screen: kept %d of %d candidates; rejected %s", len(kept),
             len(cands["features"]), dict(reasons))
    return kept


def register(cands: dict, cand_ts: dict) -> list[dict]:
    rng = np.random.default_rng(SEED + 1)
    kept = _screen(cands, cand_ts["series"])
    by_box = collections.defaultdict(list)
    for k in sorted(kept, key=lambda k: -k["rise"]):
        by_box[k["feature"]["properties"]["box"]].append(k)
    # round-robin over boxes so fields are spread out, skipping any outside target talukas
    rows = []
    while len(rows) < N_FIELDS and any(by_box.values()):
        for b in sorted(by_box):
            while by_box[b] and len(rows) < N_FIELDS:
                c = by_box[b].pop(0)
                f = c["feature"]
                ring = f["geometry"]["coordinates"][0]
                lon = sum(p[0] for p in ring[:4]) / 4
                lat = sum(p[1] for p in ring[:4]) / 4
                addr = geo.reverse_geocode(lon, lat)
                county = addr.get("county")
                if county and county not in TARGET_TALUKAS:
                    continue
                taluka = county or f["properties"]["box_taluka"]
                village = geo.place_name(addr) or geo.nearest_cached_place(lon, lat, taluka) or "Unknown"
                planting = c["start"] + dt.timedelta(days=int(rng.integers(-5, 11)))
                rows.append({
                    "cid": f["properties"]["cid"], "geometry": f["geometry"], "lon": lon, "lat": lat,
                    "village": village, "taluka": taluka,
                    "area_ha": f["properties"]["area_ha"], "planting": planting,
                    "season": season_for(planting),
                })
                break
    rows.sort(key=lambda r: (r["taluka"], r["village"], -r["lat"]))
    names = list(VARIETY_WEIGHTS)
    probs = np.array([VARIETY_WEIGHTS[n] for n in names])
    out = []
    for i, r in enumerate(rows, 1):
        fid = f"F{i:03d}"
        out.append({
            "type": "Feature",
            "geometry": r["geometry"],
            "properties": {
                "id": fid, "name": f"Field {fid}", "village": r["village"],
                "taluka": r["taluka"], "farmer": f"Demo farmer {i}", "area_ha": r["area_ha"],
                "season": r["season"], "planting_date": r["planting"].isoformat(),
                "variety": str(rng.choice(names, p=probs)), "synthetic": True,
            },
            "_cid": r["cid"],
        })
    assert all(f["properties"]["variety"] in VARIETIES for f in out)
    log.info("registered %d fields in %d villages; seasons %s", len(out),
             len({(f["properties"]["taluka"], f["properties"]["village"]) for f in out}),
             dict(collections.Counter(f["properties"]["season"] for f in out)))
    return out


def write_fields(fields: list[dict]) -> None:
    fc = {
        "type": "FeatureCollection",
        "name": "kapnisetu_demo_fields",
        "note": "Field locations were picked from real ESA WorldCover cropland that stayed green "
                "in Sentinel-2 imagery in Apr-May 2026 and whose real Sentinel-1 history shows "
                "a standing crop. Boundaries are approximate rectangles. Registration details "
                "(farmer, season, planting date, variety) are SYNTHETIC.",
        "features": [{k: v for k, v in f.items() if not k.startswith("_")} for f in fields],
    }
    txt = json.dumps(fc, separators=(",", ":"))
    (DATA_DIR / "fields.geojson").write_text(txt)
    (WEB_DATA_DIR / "fields.geojson").write_text(txt)
    (DATA_DIR / "field_candidate_map.json").write_text(
        json.dumps({f["properties"]["id"]: f["_cid"] for f in fields}, indent=0))


def load_fields() -> list[dict]:
    fc = json.loads((DATA_DIR / "fields.geojson").read_text())
    cmap = json.loads((DATA_DIR / "field_candidate_map.json").read_text())
    for f in fc["features"]:
        f["_cid"] = cmap[f["properties"]["id"]]
    return fc["features"]


def nearest_spacing_m(fields: list[dict]) -> float:
    pts = [geo.to_utm(*np.mean(f["geometry"]["coordinates"][0][:4], axis=0)) for f in fields]
    best = math.inf
    for i in range(len(pts)):
        for j in range(i + 1, len(pts)):
            best = min(best, math.dist(pts[i], pts[j]))
    return best
