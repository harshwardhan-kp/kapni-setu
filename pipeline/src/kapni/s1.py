"""Step 2: real Sentinel-1 backscatter per candidate field.

Source: Microsoft Planetary Computer ``sentinel-1-rtc`` (radiometrically terrain corrected
gamma-nought, linear power, 10 m, UTM 43N). URLs are signed anonymously with the
``planetary-computer`` package. We keep a single relative orbit so that viewing geometry is
the same for every acquisition.

Reading strategy: for every 2.5 km analysis box that holds candidates, ``odc-stac`` loads only
that small window from each scene (the COGs are tiled, so only a few tiles are fetched). For
each field we keep the pixels strictly inside the rectangle (one-pixel inner buffer drops
mixed edge pixels), discard no-data / layover pixels (<= 0 or NaN), and average in linear
power before converting to dB.
"""

from __future__ import annotations

import collections
import json
import logging
import time

import numpy as np

from . import geo
from .config import CACHE_DIR, S1_START, TODAY
from .mathutil import mean_db

log = logging.getLogger(__name__)

S1_DIR = CACHE_DIR / "s1"
ITEMS_PATH = CACHE_DIR / "s1_items.json"
CAND_TS_PATH = CACHE_DIR / "candidate_timeseries.json"
MIN_VALID_FRACTION = 0.7
SOURCE = "Sentinel-1 RTC (Microsoft Planetary Computer)"


def search_items(bbox) -> list:
    """All RTC scenes over ``bbox``, restricted to the most frequent relative orbit."""
    import pystac
    import pystac_client

    if ITEMS_PATH.exists():
        data = json.loads(ITEMS_PATH.read_text())
        if data.get("end") == TODAY.isoformat():
            return [pystac.Item.from_dict(d) for d in data["items"]]
    client = pystac_client.Client.open(geo.STAC_URL)  # unsigned; we sign at read time
    items = list(client.search(collections=["sentinel-1-rtc"], bbox=bbox,
                               datetime=f"{S1_START.isoformat()}/{TODAY.isoformat()}").items())
    orbits = collections.Counter(
        (it.properties.get("sat:relative_orbit"), it.properties.get("sat:orbit_state"))
        for it in items)
    log.info("sentinel-1-rtc scenes by (relative orbit, pass): %s", dict(orbits))
    (orbit, state), _ = orbits.most_common(1)[0]
    items = [it for it in items if it.properties.get("sat:relative_orbit") == orbit
             and it.properties.get("sat:orbit_state") == state]
    # one scene per day (if a field sits in two slices the first full one is fine here)
    by_day = {}
    for it in sorted(items, key=lambda i: i.datetime):
        by_day.setdefault(it.datetime.date(), it)
    items = list(by_day.values())
    ITEMS_PATH.write_text(json.dumps({"end": TODAY.isoformat(), "orbit": orbit, "state": state,
                                      "items": [it.to_dict() for it in items]}))
    return items


def _rect_pixels(gbox, utm_bounds) -> tuple[slice, slice]:
    """Row/col slices of the rectangle on the box grid, with a one-pixel inner buffer."""
    a = gbox.affine
    x0, y0, x1, y1 = utm_bounds
    c0 = round((x0 - a.c) / a.a)
    c1 = round((x1 - a.c) / a.a)
    r0 = round((y1 - a.f) / a.e)
    r1 = round((y0 - a.f) / a.e)
    return slice(r0 + 1, r1 - 1), slice(c0 + 1, c1 - 1)


def _load_box(box: geo.Box, items) -> dict:
    """Load VV/VH for one box (cached as npz) and return arrays + dates."""
    import odc.stac
    import planetary_computer

    path = S1_DIR / f"{box.id}.npz"
    ids = [it.id for it in items]
    if path.exists():
        z = np.load(path, allow_pickle=False)
        if list(z["ids"]) == ids:
            return {"vv": z["vv"], "vh": z["vh"], "ids": ids}
    t0 = time.time()
    ds = odc.stac.load(items, bands=["vv", "vh"], geobox=box.geobox(), resampling="nearest",
                       groupby="id", patch_url=planetary_computer.sign, pool=16,
                       dtype="float32", fail_on_error=False)
    # odc orders by time; map back to item order
    order = {it.id: k for k, it in enumerate(items)}
    vv = np.full((len(items),) + ds["vv"].shape[1:], np.nan, dtype="float32")
    vh = np.full_like(vv, np.nan)
    times = [np.datetime64(it.datetime.replace(tzinfo=None), "ns") for it in items]
    for k, t in enumerate(ds.time.values):
        idx = int(np.argmin([abs(t - tt) for tt in times]))
        vv[idx] = ds["vv"].values[k]
        vh[idx] = ds["vh"].values[k]
    for arr in (vv, vh):
        arr[~np.isfinite(arr) | (arr <= 0)] = np.nan
    S1_DIR.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(path, vv=vv, vh=vh, ids=np.array(ids))
    log.info("box %s: loaded %d scenes in %.0fs", box.id, len(order), time.time() - t0)
    return {"vv": vv, "vh": vh, "ids": ids}


def field_series(vv: np.ndarray, vh: np.ndarray, items) -> list[dict]:
    """Per-acquisition field means. ``vv``/``vh`` are (time, n_pixels) linear power."""
    pts = []
    n_total = vv.shape[1]
    for k, it in enumerate(items):
        ok = np.isfinite(vv[k]) & np.isfinite(vh[k])
        n = int(ok.sum())
        if n_total == 0 or n / n_total < MIN_VALID_FRACTION:
            continue
        vv_db = mean_db(vv[k][ok])
        vh_db = mean_db(vh[k][ok])
        pts.append({
            "date": it.datetime.date().isoformat(),
            "vv_db": round(vv_db, 2),
            "vh_db": round(vh_db, 2),
            "ratio_db": round(vh_db - vv_db, 2),
            "orbit": it.properties.get("sat:orbit_state", "descending"),
            "n_pixels": n,
        })
    return pts


def fetch(candidates: dict, force: bool = False) -> dict:
    """Return {candidate id: [points...]} for all candidates (cached)."""
    if CAND_TS_PATH.exists() and not force:
        cached = json.loads(CAND_TS_PATH.read_text())
        if cached.get("end") == TODAY.isoformat():
            return cached
    geo.configure_gdal()
    feats = candidates["features"]
    xs = [f["properties"]["utm"] for f in feats]
    lon0, lat0 = geo.to_wgs84(min(b[0] for b in xs), min(b[1] for b in xs))
    lon1, lat1 = geo.to_wgs84(max(b[2] for b in xs), max(b[3] for b in xs))
    items = search_items((lon0, lat0, lon1, lat1))
    log.info("using %d scenes, %s to %s", len(items), items[0].datetime.date(),
             items[-1].datetime.date())
    by_box = collections.defaultdict(list)
    for f in feats:
        by_box[f["properties"]["box"]].append(f)
    from .fields import BOX_HALF_M, BOXES_PATH

    box_meta = {b["id"]: b for b in json.loads(BOXES_PATH.read_text())["boxes"]}
    out: dict = {"end": TODAY.isoformat(), "source": SOURCE,
                 "relative_orbit": items[0].properties.get("sat:relative_orbit"),
                 "series": {}}
    for n, (bid, fs) in enumerate(sorted(by_box.items()), 1):
        b = box_meta[bid]
        box = geo.Box.around(bid, b["lon"], b["lat"], half_m=BOX_HALF_M)
        for attempt in range(3):
            try:
                arr = _load_box(box, items)
                break
            except (OSError, RuntimeError, ValueError) as e:
                log.warning("box %s load failed (%s), retry %d", bid, e, attempt + 1)
                time.sleep(5 * (attempt + 1))
        else:
            continue
        gbox = box.geobox()
        for f in fs:
            rs, cs = _rect_pixels(gbox, f["properties"]["utm"])
            vv = arr["vv"][:, rs, cs].reshape(len(items), -1)
            vh = arr["vh"][:, rs, cs].reshape(len(items), -1)
            out["series"][f["properties"]["cid"]] = field_series(vv, vh, items)
        log.info("[%d/%d] box %s: %d fields", n, len(by_box), bid, len(fs))
    CAND_TS_PATH.write_text(json.dumps(out))
    return out
