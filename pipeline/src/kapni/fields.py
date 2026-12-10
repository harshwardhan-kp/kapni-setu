"""Step 1: find sugarcane-like candidate fields from real optical + land-cover data.

Recipe (all inputs are real, open data from Microsoft Planetary Computer):
  * a grid of points (~7.7 km apart) over the Baramati / Indapur / Daund belt, kept only if
    the point reverse-geocodes (OpenStreetMap Nominatim) into one of those talukas;
  * ESA WorldCover 2021 (10 m) cropland pixels (class 40);
  * Sentinel-2 L2A NDVI in the dry season (Apr-May 2026), cloud/shadow masked with the
    scene classification layer; a pixel must stay green (NDVI > 0.5) on most clear dates.
    In this belt, a crop that is green in peak summer is almost always irrigated cane.
  * a quick 40 m screen ranks the grid boxes by how much "green cropland" they hold; the
    best boxes (spread over the three talukas) are analysed at 10 m;
  * inside the remaining mask we place small axis-aligned rectangles (0.5-1.7 ha) that are
    fully cropland + green and fairly uniform, non-overlapping and spread out.

We cluster fields into a limited number of 2 km boxes on purpose: radar scenes are stored
as 5 km tiles, so a few compact clusters keep the Sentinel-1 download small (a few GB
instead of tens of GB) while still covering ~30 villages.

Output: ``pipeline/.cache/candidates.geojson`` (more candidates than we need; the
``register`` step keeps the ones whose real radar history looks like standing cane).
"""

from __future__ import annotations

import json
import logging
import math

import numpy as np

from . import geo
from .config import BELT_BBOX, CACHE_DIR, SEED, TARGET_TALUKAS

log = logging.getLogger(__name__)

CANDIDATES_PATH = CACHE_DIR / "candidates.geojson"
BOXES_PATH = CACHE_DIR / "boxes.json"

GRID_STEP_DEG = 0.07
S2_WINDOW = "2026-04-01/2026-05-31"
S2_MAX_CLOUD = 10
S2_DATES_PER_TILE = 5
NDVI_MIN = 0.5
N_BOXES = 18
BOX_HALF_M = 1000.0
MIN_BOX_SPACING_KM = 7.0
# rectangle sizes in 10 m pixels (rows, cols) -> 0.49, 0.80, 1.20, 1.68 ha
RECT_SIZES = [(7, 7), (8, 10), (10, 12), (12, 14)]
MAX_PER_BOX = 14
MIN_CENTRE_SPACING_PX = 16  # 160 m between candidate centres
GAP_PX = 3


def _frange(a: float, b: float, step: float) -> list[float]:
    out, x = [], a
    while x < b:
        out.append(x)
        x += step
    return out


def grid_points() -> list[dict]:
    """Grid points over the belt, filtered to the target talukas."""
    lon0, lat0, lon1, lat1 = BELT_BBOX
    lons = _frange(lon0 + GRID_STEP_DEG / 2, lon1, GRID_STEP_DEG)
    lats = _frange(lat0 + GRID_STEP_DEG / 2, lat1, GRID_STEP_DEG)
    pts = []
    for lat in lats:
        for lon in lons:
            addr = geo.reverse_geocode(lon, lat)
            taluka = addr.get("county")
            if "Pune" not in (addr.get("state_district") or "") or taluka not in TARGET_TALUKAS:
                continue
            pts.append({"id": f"G{len(pts):03d}", "lon": round(lon, 5), "lat": round(lat, 5),
                        "taluka": taluka})
    log.info("grid: %d of %d points inside %s", len(pts), len(lons) * len(lats), TARGET_TALUKAS)
    return pts


def _worldcover_items(bbox):
    items = list(geo.catalog().search(collections=["esa-worldcover"], bbox=bbox).items())
    vers = sorted({it.properties.get("esa_worldcover:product_version", "") for it in items})
    return [it for it in items if it.properties.get("esa_worldcover:product_version") == vers[-1]]


def _s2_items(bbox):
    """A few of the clearest dry-season scenes per Sentinel-2 tile, spread over time."""
    search = geo.catalog().search(
        collections=["sentinel-2-l2a"], bbox=bbox, datetime=S2_WINDOW,
        query={"eo:cloud_cover": {"lt": S2_MAX_CLOUD}},
    )
    by_tile: dict[str, list] = {}
    for it in search.items():
        by_tile.setdefault(it.properties.get("s2:mgrs_tile", "?"), []).append(it)
    chosen = []
    for tile, its in by_tile.items():
        its.sort(key=lambda i: i.datetime)
        if len(its) > S2_DATES_PER_TILE:
            idx = np.linspace(0, len(its) - 1, S2_DATES_PER_TILE).round().astype(int)
            its = [its[i] for i in sorted(set(idx))]
        chosen.extend(its)
        log.info("S2 tile %s: %s", tile, [i.datetime.date().isoformat() for i in its])
    return chosen


def _masks(box: geo.Box, wc_items, s2_items, resolution: int = 10):
    import odc.stac
    from odc.geo.geobox import GeoBox
    from shapely.geometry import box as sbox
    from shapely.geometry import shape

    gbox = GeoBox.from_bbox(box.bounds, crs=f"EPSG:{geo.UTM_EPSG}", resolution=resolution)
    bb = sbox(*box.bbox_wgs84())
    wc = [it for it in wc_items if shape(it.geometry).intersects(bb)]
    s2 = [it for it in s2_items if shape(it.geometry).contains(bb)]
    if not wc or len(s2) < 2:
        return None
    lc = odc.stac.load(wc, bands=["map"], geobox=gbox, resampling="mode" if resolution > 10
                       else "nearest", groupby="solar_day")
    cropland = lc["map"].max("time").values == 40

    ds = odc.stac.load(s2, bands=["B04", "B08", "SCL"], geobox=gbox,
                       resampling={"SCL": "nearest", "*": "average" if resolution > 10
                                   else "nearest"},
                       groupby="solar_day", pool=8)
    red = ds["B04"].values.astype("float32")
    nir = ds["B08"].values.astype("float32")
    scl = ds["SCL"].values
    valid = np.isin(scl, [4, 5, 6, 7]) & (red > 0) & (nir > 0)
    # Sentinel-2 Processing Baseline >= 04.00 adds a +1000 DN BOA offset.
    if float(s2[0].properties.get("s2:processing_baseline", "0")) >= 4.0:
        red = np.maximum(red - 1000.0, 1.0)
        nir = np.maximum(nir - 1000.0, 1.0)
    clear = valid
    with np.errstate(divide="ignore", invalid="ignore"):
        ndvi = np.where(clear, (nir - red) / (nir + red), np.nan)
    good = np.nanmean(clear, axis=(1, 2)) > 0.8
    ndvi = ndvi[good]
    if ndvi.shape[0] < 2:
        return None
    n_obs = np.isfinite(ndvi).sum(0)
    filled = np.where(np.isfinite(ndvi), ndvi, -1.0)
    # "stays green": the 25th percentile of clear-sky NDVI over Apr-May is above threshold
    p25 = np.percentile(filled, 25, axis=0)
    with np.errstate(invalid="ignore"):
        mean = np.nanmean(ndvi, axis=0)
    green = (p25 > NDVI_MIN) & (n_obs >= 2)
    return {"gbox": gbox, "cropland": cropland, "green": green, "ndvi_mean": mean,
            "ndvi_p25": p25, "n_dates": int(ndvi.shape[0])}


def _choose_boxes(screened: list[dict]) -> list[dict]:
    """Greedy pick of the greenest boxes with a per-taluka quota and minimum spacing."""
    quota = {t: math.ceil(N_BOXES / len(TARGET_TALUKAS)) for t in TARGET_TALUKAS}
    chosen: list[dict] = []
    for b in sorted(screened, key=lambda b: -b["green_cropland"]):
        if len(chosen) >= N_BOXES or quota[b["taluka"]] == 0 or b["green_cropland"] < 0.03:
            continue
        x, y = geo.to_utm(b["lon"], b["lat"])
        if any(math.hypot(x - c["x"], y - c["y"]) < MIN_BOX_SPACING_KM * 1000 for c in chosen):
            continue
        quota[b["taluka"]] -= 1
        chosen.append({**b, "x": x, "y": y})
    return chosen


def _valid_positions(mask: np.ndarray, h: int, w: int) -> np.ndarray:
    s = np.pad(mask.astype("int32"), ((1, 0), (1, 0))).cumsum(0).cumsum(1)
    tot = s[h:, w:] - s[:-h, w:] - s[h:, :-w] + s[:-h, :-w]
    return np.argwhere(tot == h * w)


def _place_rects(m: dict, rng: np.random.Generator) -> list[dict]:
    mask = m["cropland"] & m["green"]
    ndvi = m["ndvi_mean"]
    taken = np.zeros_like(mask, dtype=bool)
    centres: list[tuple[float, float]] = []
    out = []
    for _ in range(MAX_PER_BOX * 4):
        if len(out) >= MAX_PER_BOX:
            break
        h, w = RECT_SIZES[rng.integers(len(RECT_SIZES))]
        if rng.random() < 0.5:
            h, w = w, h
        pos = _valid_positions(mask & ~taken, h, w)
        if len(pos) == 0:
            continue
        rng.shuffle(pos)
        for i, j in pos[:500]:
            ci, cj = i + h / 2, j + w / 2
            if any((ci - a) ** 2 + (cj - b) ** 2 < MIN_CENTRE_SPACING_PX**2 for a, b in centres):
                continue
            patch = ndvi[i:i + h, j:j + w]
            if np.nanstd(patch) > 0.06:
                continue
            taken[max(i - GAP_PX, 0):i + h + GAP_PX, max(j - GAP_PX, 0):j + w + GAP_PX] = True
            centres.append((ci, cj))
            out.append({"row": int(i), "col": int(j), "h": h, "w": w,
                        "ndvi_mean": float(np.nanmean(patch)),
                        "ndvi_p25": float(np.mean(m["ndvi_p25"][i:i + h, j:j + w]))})
            break
    return out


def build_candidates(force: bool = False) -> dict:
    if CANDIDATES_PATH.exists() and not force:
        log.info("candidates cached: %s", CANDIDATES_PATH)
        return json.loads(CANDIDATES_PATH.read_text())
    geo.configure_gdal()
    rng = np.random.default_rng(SEED)
    pts = grid_points()
    wc_items = _worldcover_items(BELT_BBOX)
    s2_items = _s2_items(BELT_BBOX)
    log.info("worldcover items: %d, sentinel-2 scenes used: %d", len(wc_items), len(s2_items))

    screened = []
    for p in pts:
        box = geo.Box.around(p["id"], p["lon"], p["lat"], half_m=3000.0)
        try:
            m = _masks(box, wc_items, s2_items, resolution=40)
        except (OSError, RuntimeError, ValueError) as e:
            log.warning("screen %s failed: %s", p["id"], e)
            continue
        if m is None:
            continue
        frac = float((m["cropland"] & m["green"]).mean())
        screened.append({**p, "green_cropland": round(frac, 4)})
        log.info("screen %s (%s): green cropland %.1f%%", p["id"], p["taluka"], 100 * frac)

    boxes = _choose_boxes(screened)
    feats, box_meta = [], []
    for b in boxes:
        # centre the 2 km box on the greenest part of the 6 km screening window
        box = geo.Box.around(b["id"], b["lon"], b["lat"], half_m=3000.0)
        m40 = _masks(box, wc_items, s2_items, resolution=40)
        g = (m40["cropland"] & m40["green"]).astype("float32")
        k = int(BOX_HALF_M * 2 / 40)
        best, bi, bj = -1.0, 0, 0
        s = np.pad(g, ((1, 0), (1, 0))).cumsum(0).cumsum(1)
        tot = s[k:, k:] - s[:-k, k:] - s[k:, :-k] + s[:-k, :-k]
        bi, bj = np.unravel_index(int(np.argmax(tot)), tot.shape)
        best = float(tot[bi, bj]) / (k * k)
        a = m40["gbox"].affine
        cx = a.c + a.a * (bj + k / 2)
        cy = a.f + a.e * (bi + k / 2)
        lon, lat = geo.to_wgs84(cx, cy)
        bm = {"id": b["id"], "lon": round(float(lon), 5), "lat": round(float(lat), 5),
              "taluka": b["taluka"], "green_cropland_40m": round(best, 3)}
        box = geo.Box.around(bm["id"], bm["lon"], bm["lat"], half_m=BOX_HALF_M)
        m = _masks(box, wc_items, s2_items, resolution=10)
        if m is None:
            continue
        rects = _place_rects(m, rng)
        bm["n_candidates"] = len(rects)
        box_meta.append(bm)
        log.info("box %s (%s): green cropland %.0f%% at 10 m, %d candidates, %d S2 dates",
                 b["id"], b["taluka"], 100 * (m["cropland"] & m["green"]).mean(), len(rects),
                 m["n_dates"])
        a = m["gbox"].affine
        for n, r in enumerate(rects):
            x0 = a.c + a.a * r["col"]
            x1 = x0 + a.a * r["w"]
            y_top = a.f + a.e * r["row"]
            y_bot = y_top + a.e * r["h"]
            feats.append({
                "type": "Feature",
                "geometry": {"type": "Polygon",
                             "coordinates": [geo.rect_polygon_utm(x0, y_bot, x1, y_top)]},
                "properties": {
                    "cid": f"{b['id']}-{n:02d}", "box": b["id"], "box_taluka": b["taluka"],
                    "area_ha": round(r["h"] * r["w"] * 100 / 10_000, 2),
                    "utm": [x0, y_bot, x1, y_top],
                    "ndvi_aprmay_mean": round(r["ndvi_mean"], 3),
                    "ndvi_aprmay_p25": round(r["ndvi_p25"], 3),
                },
            })
    BOXES_PATH.write_text(json.dumps({"screened": screened, "boxes": box_meta}, indent=1))
    fc = {"type": "FeatureCollection", "features": feats}
    CANDIDATES_PATH.write_text(json.dumps(fc))
    log.info("wrote %d candidates in %d boxes to %s", len(feats), len(box_meta), CANDIDATES_PATH)
    return fc
