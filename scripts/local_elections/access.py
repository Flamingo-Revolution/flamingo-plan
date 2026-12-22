"""Access to services: for every residential building, whether one service of each pillar is within walking distance.

The same method as Plani Flamingo's `scripts/build-data.ts`, from GeoJSON instead of an OSM PBF, so any country's
extract fits (`ogr2ogr` or `osmium export` to GeoJSON, tags as properties or in `all_tags`):

* **units**: polygons with properties `municipality`, `name` and optionally `slug`, `kind` (urban/rural), `region`.
* **services**: points or areas with OSM tags; a pillar's rule in the spec decides what counts. An area is reached at
  its edge (a point every ~40 m of its outline). Optional `quality` 0–1 (a checked service), `state` ('closed' or
  'missing' is left out).
* **buildings**: footprints with OSM tags. Homes are residential (or untyped) buildings without a business or public
  use; each weighs its footprint × floors, so a block of flats counts more than a house.

Distances are straight lines in a local equirectangular projection around the data's mean latitude (under 2 % error
over a few degrees of latitude). Results are shares of residential floor area, per unit and per municipality.
"""
from __future__ import annotations

import json
import math
import re
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any, Iterable

from .territory import jsum
from .model import Indicators, Municipality, Spec, Unit

Ring = list[list[float]]
Polygon = list[Ring]


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def polygons_of(g: dict[str, Any] | None) -> list[Polygon]:
    if not g:
        return []
    if g["type"] == "Polygon":
        return [g["coordinates"]]
    if g["type"] == "MultiPolygon":
        return g["coordinates"]
    return []


def in_ring(x: float, y: float, ring: Ring) -> bool:
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def in_polygons(x: float, y: float, polys: list[Polygon]) -> bool:
    return any(in_ring(x, y, p[0]) and not any(in_ring(x, y, h) for h in p[1:]) for p in polys)


def centroid(g: dict[str, Any] | None) -> tuple[float, float] | None:
    if not g:
        return None
    if g["type"] == "Point":
        return g["coordinates"][0], g["coordinates"][1]
    pts = [pt for poly in polygons_of(g) for pt in poly[0]]
    if g["type"] == "LineString":
        pts = g["coordinates"]
    if not pts:
        return None
    return jsum(p[0] for p in pts) / len(pts), jsum(p[1] for p in pts) / len(pts)


class Projection:
    """Local metric projection: metres east and north of the equator / meridian, scaled at `lat0`."""

    def __init__(self, lat0: float):
        self.kx = 111320 * math.cos(math.radians(lat0))
        self.ky = 110574

    def xy(self, lon: float, lat: float) -> tuple[float, float]:
        return lon * self.kx, lat * self.ky

    def area_km2(self, polys: list[Polygon]) -> float:
        total = 0.0
        for poly in polys:
            for k, ring in enumerate(poly):
                a = 0.0
                pts = [self.xy(p[0], p[1]) for p in ring]
                for i in range(len(pts)):
                    x1, y1 = pts[i]
                    x2, y2 = pts[(i + 1) % len(pts)]
                    a += x1 * y2 - x2 * y1
                total += (abs(a) / 2) * (1 if k == 0 else -1)
        return total / 1e6


class Grid:
    """Spatial hash of points in metres, each with a quality score (-1: not rated): "what is within r?"."""

    def __init__(self, proj: Projection, size: float = 200):
        self.proj, self.size = proj, size
        self.cells: dict[tuple[int, int], list[tuple[float, float, float]]] = defaultdict(list)

    def add(self, lon: float, lat: float, q: float = -1) -> None:
        x, y = self.proj.xy(lon, lat)
        self.cells[(math.floor(x / self.size), math.floor(y / self.size))].append((x, y, q))

    def within(self, lon: float, lat: float, r: float) -> tuple[bool, float]:
        x, y = self.proj.xy(lon, lat)
        cx, cy, span = math.floor(x / self.size), math.floor(y / self.size), math.ceil(r / self.size)
        found, best = False, -1.0
        for i in range(-span, span + 1):
            for j in range(-span, span + 1):
                for px, py, pq in self.cells.get((cx + i, cy + j), ()):
                    if math.hypot(px - x, py - y) <= r:
                        found = True
                        best = max(best, pq)
        return found, best


class PolyIndex:
    """Which polygon is this point in, over many polygons, through a 0.05° bbox index."""

    STEP = 0.05

    def __init__(self) -> None:
        self.cells: dict[tuple[int, int], list[int]] = defaultdict(list)
        self.items: list[tuple[list[Polygon], tuple[float, float, float, float]]] = []

    def add(self, polys: list[Polygon]) -> int:
        xs = [p[0] for poly in polys for p in poly[0]]
        ys = [p[1] for poly in polys for p in poly[0]]
        bbox = (min(xs), min(ys), max(xs), max(ys))
        self.items.append((polys, bbox))
        idx = len(self.items) - 1
        s = self.STEP
        for i in range(math.floor(bbox[0] / s), math.floor(bbox[2] / s) + 1):
            for j in range(math.floor(bbox[1] / s), math.floor(bbox[3] / s) + 1):
                self.cells[(i, j)].append(idx)
        return idx

    def find(self, lon: float, lat: float) -> int:
        for idx in self.cells.get((math.floor(lon / self.STEP), math.floor(lat / self.STEP)), ()):
            polys, b = self.items[idx]
            if b[0] <= lon <= b[2] and b[1] <= lat <= b[3] and in_polygons(lon, lat, polys):
                return idx
        return -1


def tags_of(props: dict[str, Any]) -> dict[str, str]:
    t = {k: str(v) for k, v in props.items() if v is not None and not isinstance(v, (dict, list))}
    extra = props.get("all_tags") or props.get("tags")
    if isinstance(extra, str):
        try:
            extra = json.loads(extra)
        except ValueError:
            extra = None
    if isinstance(extra, dict):
        t.update({k: str(v) for k, v in extra.items()})
    return t


def features(path: str | Path) -> Iterable[dict[str, Any]]:
    """Features of a GeoJSON FeatureCollection, or of a GeoJSONSeq file (one feature per line)."""
    text = Path(path).read_text(encoding="utf-8")
    if text.lstrip().startswith("{") and '"FeatureCollection"' in text[:2000]:
        yield from json.loads(text)["features"]
        return
    for line in text.splitlines():
        line = line.strip().lstrip("\x1e")
        if line:
            yield json.loads(line)


def _access_points(g: dict[str, Any], proj: Projection) -> list[tuple[float, float]]:
    if g["type"] == "Point":
        return [tuple(g["coordinates"][:2])]
    pts, last = [], None
    for poly in polygons_of(g):
        for lon, lat, *_ in poly[0]:
            xy = proj.xy(lon, lat)
            if last is None or math.hypot(xy[0] - last[0], xy[1] - last[1]) > 40:
                pts.append((lon, lat))
                last = xy
    c = centroid(g)
    return pts or ([c] if c else [])


def compute(spec: Spec, units_path: str | Path, services_path: str | Path, buildings_path: str | Path,
            ) -> tuple[dict[str, Municipality], list[Unit]]:
    """Municipalities and units with their measured indicators, from three GeoJSON files."""
    h = spec.homes
    residential = set(h.get("building_values", ["yes", "house", "apartments", "residential"]))
    not_home = h.get("not_home_keys", ["amenity", "shop", "office"])
    max_fp, max_lv, min_w = h.get("max_footprint_m2", 20000), h.get("max_levels", 40), h.get("min_weight_m2", 15)
    keys = list(spec.pillars)

    raw_units = [f for f in features(units_path) if polygons_of(f.get("geometry"))]
    lats = [p[1] for f in raw_units for poly in polygons_of(f["geometry"]) for p in poly[0]]
    proj = Projection(h.get("lat0") or (jsum(lats) / len(lats) if lats else 0))

    units: list[Unit] = []
    polys: list[list[Polygon]] = []
    munis: dict[str, Municipality] = {}
    index = PolyIndex()
    for f in raw_units:
        pr = f.get("properties", {})
        m_name = pr["municipality"]
        m_slug = slugify(m_name)
        munis.setdefault(m_slug, Municipality(slug=m_slug, name=m_name, region=pr.get("region", "")))
        u = Unit(slug=pr.get("slug") or slugify(pr["name"]), municipality=m_slug, name=pr["name"], kind=pr.get("kind") or "rural")
        ps = polygons_of(f["geometry"])
        u.indicators.area_km2 = round(proj.area_km2(ps), 1)
        units.append(u)
        polys.append(ps)
        index.add(ps)

    grids = {k: Grid(proj) for k in keys}
    counts = [dict.fromkeys(keys, 0) for _ in units]
    seen: set[str] = set()
    for f in features(services_path):
        g = f.get("geometry")
        t = tags_of(f.get("properties", {}))
        pillar = next((k for k in keys if spec.pillars[k].matches(t)), None)
        c = centroid(g)
        if not pillar or not c or t.get("state") in ("closed", "missing"):
            continue
        # A school mapped as a node inside its own grounds is one school: dedupe by pillar + name + ~150 m.
        key = f"{pillar}|{t.get('name', '').lower()}|{round(c[0] * 700)}|{round(c[1] * 900)}"
        if t.get("name") and key in seen:
            continue
        seen.add(key)
        q = float(t["quality"]) if t.get("quality") not in (None, "") else -1
        for lon, lat in _access_points(g, proj):
            grids[pillar].add(lon, lat, q)
        u = index.find(*c)
        if u >= 0:
            counts[u][pillar] += 1

    w_total = [0.0] * len(units)
    homes = [0] * len(units)
    reached = [dict.fromkeys(keys, 0.0) for _ in units]
    rated = [dict.fromkeys(keys, 0.0) for _ in units]
    score = [dict.fromkeys(keys, 0.0) for _ in units]
    for f in features(buildings_path):
        t = tags_of(f.get("properties", {}))
        if t.get("building") not in residential or any(t.get(k) for k in not_home):
            continue
        c = centroid(f.get("geometry"))
        if not c:
            continue
        u = index.find(*c)
        if u < 0:
            continue
        try:
            floors = min(max(int(t.get("building:levels", "1")), 1), max_lv)
        except ValueError:
            floors = 1
        w = min(proj.area_km2(polygons_of(f["geometry"])) * 1e6, max_fp) * floors
        if w <= min_w:
            continue
        homes[u] += 1
        w_total[u] += w
        for k in keys:
            near, best = grids[k].within(c[0], c[1], spec.pillars[k].walk_m)
            if not near:
                continue
            reached[u][k] += w
            if best >= 0:
                rated[u][k] += w
                score[u][k] += w * best

    for i, u in enumerate(units):
        u.indicators = _indicators(keys, homes[i], w_total[i], counts[i], reached[i], rated[i], score[i], u.indicators.area_km2)
    for slug, m in munis.items():
        idx = [i for i, u in enumerate(units) if u.municipality == slug]
        tot = lambda arr: {k: jsum(arr[i][k] for i in idx) for k in keys}  # noqa: E731
        m.indicators = _indicators(keys, jsum(homes[i] for i in idx), jsum(w_total[i] for i in idx), tot(counts),
                                   tot(reached), tot(rated), tot(score), round(jsum(units[i].indicators.area_km2 for i in idx), 1))
    return munis, units


def _indicators(keys, homes, w, counts, reached, rated, score, area) -> Indicators:
    return Indicators(
        homes=homes, floor_km2=round(w / 1e6, 2), area_km2=area, counts=dict(counts),
        access={k: round(100 * reached[k] / w, 1) if w else 0 for k in keys},
        quality={k: round(100 * score[k] / rated[k]) if rated[k] else None for k in keys},
        rated={k: round(100 * rated[k] / w, 1) if w else 0 for k in keys},
        floor_without={k: round((w - reached[k]) / 1e6, 2) for k in keys},
    )
