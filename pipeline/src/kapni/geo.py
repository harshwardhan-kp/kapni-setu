"""Helpers for Planetary Computer STAC access and small geo utilities."""

from __future__ import annotations

import json
import logging
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from functools import lru_cache

import numpy as np
from pyproj import Transformer

from .config import CACHE_DIR, STAC_URL, USER_AGENT, UTM_EPSG

log = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def catalog():
    import planetary_computer
    import pystac_client

    return pystac_client.Client.open(STAC_URL, modifier=planetary_computer.sign_inplace)


def configure_gdal() -> None:
    import os

    import certifi

    # If the environment provides a CA bundle (e.g. a local proxy cert in CURL_CA_BUNDLE),
    # pass it through to GDAL/PROJ before importing odc.stac/rasterio; otherwise rasterio
    # defaults GDAL_CURL_CA_BUNDLE to certifi.where() at import time.
    ca = os.environ.get("CURL_CA_BUNDLE") or certifi.where()
    os.environ.setdefault("GDAL_CURL_CA_BUNDLE", ca)
    os.environ.setdefault("PROJ_CURL_CA_BUNDLE", ca)

    import odc.stac

    odc.stac.configure_rio(
        cloud_defaults=True,
        GDAL_CURL_CA_BUNDLE=os.environ["GDAL_CURL_CA_BUNDLE"],
        GDAL_HTTP_MAX_RETRY="5",
        GDAL_HTTP_RETRY_DELAY="2",
        GDAL_CACHEMAX=512,
    )


@lru_cache(maxsize=4)
def _tf(src: int, dst: int) -> Transformer:
    return Transformer.from_crs(src, dst, always_xy=True)


def to_utm(lon, lat):
    return _tf(4326, UTM_EPSG).transform(lon, lat)


def to_wgs84(x, y):
    return _tf(UTM_EPSG, 4326).transform(x, y)


@dataclass(frozen=True)
class Box:
    """A small square analysis window on the 10 m UTM grid."""

    id: str
    x0: float
    y0: float
    x1: float
    y1: float

    @classmethod
    def around(cls, box_id: str, lon: float, lat: float, half_m: float = 1250.0) -> Box:
        x, y = to_utm(lon, lat)
        x = round(x / 10.0) * 10.0
        y = round(y / 10.0) * 10.0
        return cls(box_id, x - half_m, y - half_m, x + half_m, y + half_m)

    @property
    def bounds(self) -> tuple[float, float, float, float]:
        return (self.x0, self.y0, self.x1, self.y1)

    def geobox(self):
        from odc.geo.geobox import GeoBox

        return GeoBox.from_bbox(self.bounds, crs=f"EPSG:{UTM_EPSG}", resolution=10)

    def bbox_wgs84(self) -> tuple[float, float, float, float]:
        xs = [self.x0, self.x1, self.x0, self.x1]
        ys = [self.y0, self.y0, self.y1, self.y1]
        lon, lat = to_wgs84(xs, ys)
        return (min(lon), min(lat), max(lon), max(lat))


# --- Nominatim reverse geocoding (cached, polite: <= 1 request/second) -----

_NOMINATIM_CACHE = CACHE_DIR / "nominatim.json"
_last_call = [0.0]


def _load_geocache() -> dict:
    if _NOMINATIM_CACHE.exists():
        return json.loads(_NOMINATIM_CACHE.read_text())
    return {}


def reverse_geocode(lon: float, lat: float, zoom: int = 14) -> dict:
    """Return the Nominatim ``address`` dict for a point (cached on disk)."""
    key = f"{lat:.4f},{lon:.4f},{zoom}"
    cache = _load_geocache()
    if key in cache:
        return cache[key]
    wait = 1.1 - (time.time() - _last_call[0])
    if wait > 0:
        time.sleep(wait)
    q = urllib.parse.urlencode(
        {"lat": f"{lat:.5f}", "lon": f"{lon:.5f}", "format": "jsonv2", "zoom": zoom,
         "accept-language": "en"}
    )
    req = urllib.request.Request(
        f"https://nominatim.openstreetmap.org/reverse?{q}", headers={"User-Agent": USER_AGENT}
    )
    address: dict = {}
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                address = json.loads(r.read()).get("address", {})
            break
        except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as e:  # network hiccup: back off and retry
            log.warning("nominatim failed (%s), retry %d", e, attempt + 1)
            time.sleep(2 * (attempt + 1))
    _last_call[0] = time.time()
    cache = _load_geocache()
    cache[key] = address
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    _NOMINATIM_CACHE.write_text(json.dumps(cache, indent=0))
    return address


def place_name(address: dict) -> str | None:
    for k in ("village", "hamlet", "town", "suburb", "neighbourhood", "city"):
        if address.get(k):
            return address[k]
    return None


def nearest_cached_place(lon: float, lat: float, taluka: str) -> str | None:
    """Fallback to the closest cached Nominatim village/town inside ``taluka``."""
    best: tuple[float, str] | None = None
    for key, addr in _load_geocache().items():
        if "Pune" not in (addr.get("state_district") or "") or addr.get("county") != taluka:
            continue
        name = place_name(addr)
        if not name:
            continue
        clat, clon, _ = key.split(",")
        d2 = (float(clat) - lat) ** 2 + (float(clon) - lon) ** 2
        if best is None or d2 < best[0]:
            best = (d2, name)
    return best[1] if best else None


def rect_polygon_utm(x0: float, y0: float, x1: float, y1: float) -> list[list[float]]:
    """Closed WGS84 ring for a UTM rectangle."""
    xs = np.array([x0, x1, x1, x0, x0])
    ys = np.array([y0, y0, y1, y1, y0])
    lon, lat = to_wgs84(xs, ys)
    return [[round(float(a), 6), round(float(b), 6)] for a, b in zip(lon, lat)]
