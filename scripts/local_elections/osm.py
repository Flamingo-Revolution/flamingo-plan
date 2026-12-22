"""The data build: from a Geofabrik extract (OpenStreetMap) to the measured access of every municipality and unit.

    local-elections data <spec> [--repo .] [--pbf x.osm.pbf]

writes, for the site and for the analysis:

    data/generated/national.json        every municipality with counts, access and an index per pillar, plus the country
    data/generated/cities/<slug>.json   one municipality: its units with counts, access and index
    public/data/<country>.json          simplified municipality outlines for the national map
    public/data/cities/<slug>.json      one municipality for its map: unit outlines, services and the gap grid

For every home (a residential or untyped building without a business or public use, weighted by footprint × floors),
whether a service of each pillar is within walking distance, straight-line, in a local metric projection. Corrections
of services (`edits`: closed or missing ones left out, moved or reclassified ones followed, new ones added, quality
scores) are applied before access is computed; the map file keeps the services as OpenStreetMap has them.

Everything country-specific is in the spec: the pillars (pillars.toml) and the `[osm]` table of country.toml: where
the extract is, which admin levels are regions, municipalities, units and sub-units, how their names are written, the
alphabet names sort by. Needs GDAL (`ogr2ogr`). Data © OpenStreetMap contributors, ODbL 1.0.

A port of the site's former scripts/build-data.ts that gives the same files on the same extract.
"""
from __future__ import annotations

import json
import math
import os
import re
import subprocess
import urllib.request
from pathlib import Path
from typing import Any, Callable, Iterable

from .access import PolyIndex, Projection, centroid, in_polygons, polygons_of
from .model import Spec
from .territory import hround, jsum

OSMCONF = Path(__file__).parent / "osmconf.ini"
USER_AGENT = "local-elections/0.1 (civic open-data analysis)"
Feature = dict[str, Any]
Polygon = list[list[list[float]]]


# ------------------------------------------------------------------------------------------------------ helpers


def slugify(s: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if not ("\u0300" <= c <= "\u036f"))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def sort_key(alphabet: list[str]) -> Callable[[str], tuple]:
    """A collation key from the spec's alphabet (letters and digraphs, in order), like localeCompare(…, lang):
    punctuation and spaces first, then digits, then the letters; case only breaks ties (lower first)."""
    letters = sorted(alphabet, key=len, reverse=True)
    pos = {a: i for i, a in enumerate(alphabet)}

    def key(s: str) -> tuple:
        low, i, primary = s.lower(), 0, []
        while i < len(low):
            for a in letters:
                if low.startswith(a, i):
                    primary.append((2, pos[a]))
                    i += len(a)
                    break
            else:
                c = low[i]
                primary.append((1, ord(c)) if c.isdigit() else (2, 1000 + ord(c)) if c.isalpha() else (0, ord(c)))
                i += 1
        return tuple(primary), tuple(0 if c.islower() else 1 for c in s)

    return key


def tags_of(f: Feature) -> dict[str, str]:
    p = f["properties"]
    t = {k: v for k, v in p.items() if isinstance(v, str)}
    extra = p.get("all_tags")
    if isinstance(extra, dict):
        t.update(extra)
    elif isinstance(extra, str):
        try:
            t.update(json.loads(extra))
        except ValueError:
            pass
    return t


class Geo:
    """Geometry in the spec's local projection, as the site computed it (same operations, same order)."""

    def __init__(self, lat0: float):
        self.kx = 111320 * math.cos(lat0 * math.pi / 180)
        self.ky = 110574

    def xy(self, lon: float, lat: float) -> tuple[float, float]:
        return lon * self.kx, lat * self.ky

    def area_km2(self, polys: list[Polygon]) -> float:
        a = 0.0
        for p in polys:
            for i, ring in enumerate(p):
                s = 0.0
                j = len(ring) - 1
                for k in range(len(ring)):
                    x1, y1 = self.xy(ring[j][0], ring[j][1])
                    x2, y2 = self.xy(ring[k][0], ring[k][1])
                    s += x1 * y2 - x2 * y1
                    j = k
                a += (1 if i == 0 else -1) * abs(s / 2)
        return a / 1e6

    def interior_point(self, polys: list[Polygon]) -> tuple[float, float] | None:
        """A point inside the largest outer ring, not the average of a C-shaped outline."""
        if not polys:
            return None
        biggest = sorted(polys, key=lambda p: -self.area_km2([p]))[0]
        c = centroid({"type": "Polygon", "coordinates": biggest})
        if c and in_polygons(c[0], c[1], [biggest]):
            return c
        x0, y0, x1, y1 = bbox(biggest)
        for f in (0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9):
            y = y0 + (y1 - y0) * f
            for i in range(1, 40):
                x = x0 + (x1 - x0) * i / 40
                if in_polygons(x, y, [biggest]):
                    return x, y
        return c

    def access_points(self, g: dict) -> list[tuple[float, float]]:
        """The point itself, a line every ~25 m along its length (a lit street), or the outline of an area every ~40 m
        (a park is reached at its edge)."""
        if g["type"] == "Point":
            return [tuple(g["coordinates"][:2])]
        if g["type"] in ("LineString", "MultiLineString"):
            lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
            pts = []
            for line in lines:
                for a, b in zip(line, line[1:]):
                    (x1, y1), (x2, y2) = self.xy(a[0], a[1]), self.xy(b[0], b[1])
                    n = max(1, math.ceil(math.hypot(x2 - x1, y2 - y1) / 25))
                    pts += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
                if line:
                    pts.append(tuple(line[-1][:2]))
            return pts
        pts, last = [], None
        for poly in polygons_of(g):
            for pt in poly[0]:
                xy = self.xy(pt[0], pt[1])
                if last is None or math.hypot(xy[0] - last[0], xy[1] - last[1]) > 40:
                    pts.append((pt[0], pt[1]))
                    last = xy
        c = centroid(g)
        return pts or ([c] if c else [])

    def simplify(self, ring: list[list[float]], tol: float) -> list[list[float]]:
        """Douglas–Peucker in metres, for light map outlines."""
        if len(ring) < 5:
            return ring
        xy = [self.xy(p[0], p[1]) for p in ring]
        keep = [0] * len(ring)
        keep[0] = keep[-1] = 1
        stack = [(0, len(ring) - 1)]
        while stack:
            a, b = stack.pop()
            mx, idx = 0.0, -1
            ax, ay = xy[a]
            bx, by = xy[b]
            dx, dy = bx - ax, by - ay
            ln = math.hypot(dx, dy)
            for i in range(a + 1, b):
                d = math.hypot(xy[i][0] - ax, xy[i][1] - ay) if ln < 1e-6 else abs(dy * xy[i][0] - dx * xy[i][1] + bx * ay - by * ax) / ln
                if d > mx:
                    mx, idx = d, i
            if mx > tol and idx > 0:
                keep[idx] = 1
                stack += [(a, idx), (idx, b)]
        return [[hround(p[0], 5), hround(p[1], 5)] for i, p in enumerate(ring) if keep[i]]

    def outline(self, polys: list[Polygon], tol: float) -> dict:
        return {"type": "MultiPolygon",
                "coordinates": [[self.simplify(p[0], tol)] for p in polys if self.area_km2([p]) > (tol / 1000) ** 2]}


def bbox(polys) -> tuple[float, float, float, float]:
    if polys and isinstance(polys[0][0][0], (int, float)):  # one polygon
        polys = [polys]
    xs = [p[0] for poly in polys for p in poly[0]]
    ys = [p[1] for poly in polys for p in poly[0]]
    return min(xs), min(ys), max(xs), max(ys)


class Grid:
    """Points in metres, hashed by cell, each with a quality score (-1: not rated)."""

    def __init__(self, geo: Geo, size: float = 200):
        self.geo, self.size = geo, size
        self.cells: dict[tuple[int, int], list[tuple[float, float, float]]] = {}
        self.rated = False

    def add(self, lon: float, lat: float, q: float = -1) -> None:
        x, y = self.geo.xy(lon, lat)
        self.cells.setdefault((math.floor(x / self.size), math.floor(y / self.size)), []).append((x, y, q))
        self.rated = self.rated or q >= 0

    def within(self, lon: float, lat: float, r: float) -> tuple[bool, float]:
        """Whether anything is within r, and the best quality within r (-1 if nothing rated is). Without rated
        points the first hit is enough."""
        x, y = self.geo.xy(lon, lat)
        cx, cy, span = math.floor(x / self.size), math.floor(y / self.size), math.ceil(r / self.size)
        found, best, cells = False, -1.0, self.cells
        for i in range(-span, span + 1):
            for j in range(-span, span + 1):
                pts = cells.get((cx + i, cy + j))
                if not pts:
                    continue
                for px, py, pq in pts:
                    if math.hypot(px - x, py - y) > r:
                        continue
                    if not self.rated:
                        return True, -1.0
                    found = True
                    if pq > best:
                        best = pq
        return found, best


# ------------------------------------------------------------------------------------------------------ extracts


def pbf_path(spec: Spec, cache: Path) -> Path:
    env = os.environ.get("LOCAL_ELECTIONS_PBF") or os.environ.get("FLAMINGO_PBF") or os.environ.get("TIRANA27_PBF")
    if env:
        return Path(env)
    o = spec.osm
    path = cache / f"{o['cache_prefix']}-latest.osm.pbf" if o.get("cache_prefix") else cache / Path(o["pbf_url"]).name
    named = cache / Path(o["pbf_url"]).name
    for p in (named, path):
        if p.exists():
            return p
    cache.mkdir(parents=True, exist_ok=True)
    print(f"Downloading {o['pbf_url']} …")
    req = urllib.request.Request(o["pbf_url"], headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req) as r, named.open("wb") as fh:
        while chunk := r.read(1 << 20):
            fh.write(chunk)
    return named


def extract(spec: Spec, pbf: Path | None, cache: Path, name: str, layer: str, where: str) -> Iterable[Feature]:
    """One OGR layer as GeoJSON lines, cached while newer than the extract (without an extract, the cache is used)."""
    out = cache / f"{spec.osm['cache_prefix']}-{name}.geojsonl"
    if pbf is not None and (not out.exists() or out.stat().st_mtime < pbf.stat().st_mtime):
        print(f"  reading {name} …")
        out.unlink(missing_ok=True)
        subprocess.run(["ogr2ogr", "-f", "GeoJSONSeq", "-lco", "RS=NO", "-oo", f"CONFIG_FILE={OSMCONF}",
                        "--config", "OSM_MAX_TMPFILE_SIZE", "2000", "-where", where, str(out), str(pbf), layer], check=True)
    with out.open(encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                yield json.loads(line)


# ------------------------------------------------------------------------------------------------------ build


def build(spec: Spec, root: Path, edits: list[dict] | None = None, pbf: Path | None = None, use_cache: bool = False,
          log=print, fetched_at: str | None = None) -> dict:
    """Run the data build and write its files under `root`. `edits`: service corrections, each
    {osm, pillar, at: [lon, lat], state, quality (0–1)}. Returns a summary."""
    o, h = spec.osm, spec.homes
    cache = root / ".cache"
    if not use_cache:
        pbf = pbf or pbf_path(spec, cache)
    fetched_at = fetched_at or (_date(pbf) if pbf else _date(cache / f"{o['cache_prefix']}-admin.geojsonl"))
    geo = Geo(h["lat0"])
    keys = list(spec.pillars)
    collate = sort_key(o.get("alphabet", []))
    ex = lambda name, layer, where: extract(spec, pbf, cache, name, layer, where)  # noqa: E731

    # 1. Outlines: regions, municipalities, units and the sub-units that replace a unit
    levels = [o["region_level"], o["municipality_level"], o["unit_level"], o["subunit_level"]]
    admin = []
    for f in ex("admin", "multipolygons", f"boundary = 'administrative' AND admin_level IN ({','.join(repr(str(x)) for x in levels)})"):
        t = tags_of(f)
        ps = polygons_of(f["geometry"])
        try:
            oid = int(f["properties"].get("osm_id") or 0)
        except ValueError:
            oid = 0
        if oid and ps and t.get("name"):
            admin.append({"level": str(f["properties"].get("admin_level")), "id": oid, "tags": t, "polys": ps})
    regions = [a for a in admin if a["level"] == str(o["region_level"]) and a["tags"]["name"].startswith(o.get("region_prefix", ""))]
    pre = o.get("municipality_prefix", "")
    munis = []
    for m in (a for a in admin if a["level"] == str(o["municipality_level"]) and a["tags"]["name"].startswith(pre)):
        local = m["tags"].get(o.get("name_key", "name"))
        name = (local or m["tags"]["name"]).removeprefix(pre) if local is not None else m["tags"]["name"].removeprefix(pre)
        p = geo.interior_point(m["polys"])
        region = next((r for r in regions if in_polygons(p[0], p[1], r["polys"])), None)
        munis.append({**m, "name": name, "slug": slugify(name), "region": region["tags"]["name"] if region else "", "area": geo.area_km2(m["polys"])})
    munis.sort(key=lambda m: collate(m["name"]))
    if len(munis) < o.get("expected_municipalities", 0):
        log(f"  only {len(munis)} municipalities found")
    muni_index = PolyIndex()
    for m in munis:
        muni_index.add(m["polys"])

    sub_re = re.compile(o["subunit_pattern"]) if o.get("subunit_pattern") else None
    subs = [a for a in admin if a["level"] == str(o["subunit_level"]) and sub_re and sub_re.search(a["tags"]["name"])]
    units: list[dict] = []
    for u in (a for a in admin if a["level"] == str(o["unit_level"])):
        p = geo.interior_point(u["polys"])
        mi = muni_index.find(*p) if p else -1
        if mi < 0:
            continue
        area = geo.area_km2(u["polys"])
        parts = [s for s in subs if (q := geo.interior_point(s["polys"])) and in_polygons(q[0], q[1], u["polys"])]
        if len(parts) > 1 and jsum(geo.area_km2(s["polys"]) for s in parts) > 0.9 * area:
            for s in parts:
                units.append({"id": s["id"], "name": _subunit_name(o, s["tags"]["name"]), "kind": "urban", "polys": s["polys"], "tags": s["tags"], "muni": mi})
            continue
        units.append({"id": u["id"], "name": u["tags"].get(o.get("name_key", "name")) or u["tags"]["name"], "kind": "rural",
                      "polys": u["polys"], "tags": u["tags"], "muni": mi})
    # Sub-units with no unit around them are units of their own.
    for s in subs:
        q = geo.interior_point(s["polys"])
        if not q or any(in_polygons(q[0], q[1], u["polys"]) for u in units):
            continue
        mi = muni_index.find(*q)
        if mi >= 0:
            units.append({"id": s["id"], "name": _subunit_name(o, s["tags"]["name"]), "kind": "urban", "polys": s["polys"], "tags": s["tags"], "muni": mi})
    # Keep the largest of duplicate outlines with the same name in one municipality.
    dedup: dict[str, dict] = {}
    for u in units:
        k = f"{u['muni']}|{u['name']}"
        if k not in dedup or geo.area_km2(u["polys"]) > geo.area_km2(dedup[k]["polys"]):
            dedup[k] = u
    unit_list = list(dedup.values())
    unit_index = PolyIndex()
    for u in unit_list:
        unit_index.add(u["polys"])

    def locate(lon: float, lat: float) -> tuple[int, int]:
        ui = unit_index.find(lon, lat)
        return (unit_list[ui]["muni"], ui) if ui >= 0 else (muni_index.find(lon, lat), -1)

    log(f"  {len(munis)} municipalities, {len(unit_list)} units")

    # 2. Services per pillar, then the corrections
    edits = edits or []
    edit_of = {e["osm"]: e for e in edits if e.get("osm")}
    services, found, seen = [], [], set()
    grids = {k: Grid(geo) for k in keys}

    def add_service(f: Feature, only: str | None = None) -> None:
        t = tags_of(f)
        pillar = next((k for k in keys if (only is None or k == only) and spec.pillars[k].matches(t)), None)
        if not pillar:
            return
        g = f["geometry"]
        c = centroid(g)
        if not c:
            return
        pr = f["properties"]
        osm = (f"relation/{pr['osm_id']}" if pr.get("osm_id") else f"way/{pr.get('osm_way_id')}") if g["type"] != "Point" else f"node/{pr.get('osm_id')}"
        # A school mapped as a node inside its own grounds is one school: dedupe by pillar + name + ~150 m.
        key = f"{pillar}|{t.get('name', '').lower()}|{_jround(c[0] * 700)}|{_jround(c[1] * 900)}"
        if t.get("name") and "LineString" not in g["type"] and key in seen:  # a street's segments are not duplicates
            return
        seen.add(key)
        found.append({"pillar": pillar, "lon": c[0], "lat": c[1], "points": geo.access_points(g), "osm": osm, "edit": edit_of.get(osm)})
        mi, ui = locate(*c)
        if mi >= 0:
            services.append({"pillar": pillar, "name": t.get(o.get("name_key", "name")) or t.get("name"), "lon": c[0], "lat": c[1], "muni": mi, "unit": ui, "osm": osm})

    svc_where = "amenity IS NOT NULL OR leisure IS NOT NULL OR healthcare IS NOT NULL OR highway IN ('bus_stop') OR public_transport IS NOT NULL OR tourism = 'museum'"
    for f in ex("svc-points", "points", svc_where):
        add_service(f)
    for f in ex("svc-areas", "multipolygons", "amenity IS NOT NULL OR leisure IS NOT NULL OR healthcare IS NOT NULL OR tourism = 'museum'"):
        add_service(f)
    for k in keys:  # a pillar's own layers (street lamps, lit roads), matched against that pillar only
        for i, x in enumerate(spec.pillars[k].extract):
            for f in ex(f"{k}-{x['layer']}{i or ''}", x["layer"], x["where"]):
                add_service(f, only=k)
    for e in edits:
        if not e.get("osm") and e.get("pillar") and e.get("at"):
            found.append({"pillar": e["pillar"], "lon": e["at"][0], "lat": e["at"][1], "points": [tuple(e["at"])], "osm": "", "edit": e})
    counted = []
    for fd in found:
        e = fd["edit"] or {}
        if e.get("state"):
            continue
        pillar = e.get("pillar") or fd["pillar"]
        lon, lat = e["at"] if e.get("at") else (fd["lon"], fd["lat"])
        points = [tuple(e["at"])] if e.get("at") else fd["points"]
        q = e["quality"] if e.get("quality") is not None else -1
        for x, y in points:
            grids[pillar].add(x, y, q)
        mi, ui = locate(lon, lat)
        if mi >= 0:
            counted.append({"pillar": pillar, "muni": mi, "unit": ui})
    applied = jsum(1 for e in edits if not e.get("osm") or any(fd["osm"] == e["osm"] for fd in found))
    log(f"  {len(services)} services; {len(counted)} counted after {applied} of {len(edits)} edits")

    # 3. Homes, with access computed on the way
    residential = set(h["building_values"])
    not_home = h["not_home_keys"]
    U, M, CELL = len(unit_list), len(munis), o.get("cell_m", 250)
    zero = lambda: dict.fromkeys(keys, 0.0)  # noqa: E731
    u_homes, u_w, u_reached = [0] * U, [0.0] * U, [zero() for _ in range(U)]
    m_homes, m_w, m_reached = [0] * M, [0.0] * M, [zero() for _ in range(M)]
    u_rated, u_score, m_rated, m_score = [zero() for _ in range(U)], [zero() for _ in range(U)], [zero() for _ in range(M)], [zero() for _ in range(M)]
    cells: dict[str, dict] = {}
    walk = {k: spec.pillars[k].walk_m for k in keys}
    for f in ex("buildings", "multipolygons", "building IS NOT NULL"):
        t = tags_of(f)
        if t.get("building") not in residential or any(t.get(k) for k in not_home):
            continue
        c = centroid(f["geometry"])
        if not c:
            continue
        mi, ui = locate(*c)
        if mi < 0:
            continue
        floors = min(max(_parse_int(t.get("building:levels")) or 1, 1), h["max_levels"])
        w = min(geo.area_km2(polygons_of(f["geometry"])) * 1e6, h["max_footprint_m2"]) * floors
        if w <= h["min_weight_m2"]:
            continue
        m_homes[mi] += 1
        m_w[mi] += w
        if ui >= 0:
            u_homes[ui] += 1
            u_w[ui] += w
        x, y = geo.xy(c[0], c[1])
        cx, cy = math.floor(x / CELL), math.floor(y / CELL)
        ck = f"{cx},{cy}"
        cell = cells.get(ck)
        if cell is None:
            cell = cells[ck] = {"homes": 0, "w": 0.0, "covered": zero(), "muni": mi, "unit": ui, "cx": cx, "cy": cy}
        cell["homes"] += 1
        cell["w"] += w
        for k in keys:
            near, q = grids[k].within(c[0], c[1], walk[k])
            if not near:
                continue
            m_reached[mi][k] += w
            cell["covered"][k] += w
            if ui >= 0:
                u_reached[ui][k] += w
            if q < 0:
                continue
            m_rated[mi][k] += w
            m_score[mi][k] += w * q
            if ui >= 0:
                u_rated[ui][k] += w
                u_score[ui][k] += w * q
    log(f"  {jsum(m_homes)} homes, {len(cells)} cells")

    # 4. Cycleways and named places
    cycle_u, cycle_m = [0.0] * U, [0.0] * M
    for f in ex("cycle-lines", "lines", "highway = 'cycleway' OR cycleway IS NOT NULL OR bicycle = 'designated' OR all_tags LIKE '%cycleway%'"):
        t = tags_of(f)
        dedicated = t.get("highway") == "cycleway" or any(v in ("lane", "track") for v in (t.get("cycleway"), t.get("cycleway:both"), t.get("cycleway:left"), t.get("cycleway:right"))) \
            or (t.get("bicycle") == "designated" and t.get("highway") != "footway")
        g = f["geometry"]
        if not dedicated or not g or g["type"] != "LineString":
            continue
        cs = g["coordinates"]
        for i in range(1, len(cs)):
            mi, ui = locate((cs[i][0] + cs[i - 1][0]) / 2, (cs[i][1] + cs[i - 1][1]) / 2)
            if mi < 0:
                continue
            x1, y1 = geo.xy(cs[i - 1][0], cs[i - 1][1])
            x2, y2 = geo.xy(cs[i][0], cs[i][1])
            km = math.hypot(x2 - x1, y2 - y1) / 1000
            cycle_m[mi] += km
            if ui >= 0:
                cycle_u[ui] += km
    place_names: list[list[str]] = [[] for _ in range(U)]
    has_town = [False] * U
    place_kinds = o.get("places", ["suburb", "neighbourhood", "quarter", "village", "town", "city"])
    for f in ex("places", "points", " OR ".join(f"""all_tags LIKE '%"place":"{p}"%'""" for p in place_kinds)):
        t, c = tags_of(f), centroid(f["geometry"])
        if not c or not t.get("name"):
            continue
        _, ui = locate(*c)
        if ui < 0:
            continue
        if t.get("place") in o.get("town_places", ["town", "city"]):
            has_town[ui] = True
        if t["name"] not in place_names[ui]:
            place_names[ui].append(t["name"])
    # Urban: the split units of a city, else the unit named like the municipality and any with a town in it.
    split = {u["muni"] for u in unit_list if u["kind"] == "urban"}
    for i, u in enumerate(unit_list):
        if u["muni"] not in split and (has_town[i] or slugify(u["name"]) == munis[u["muni"]]["slug"]):
            u["kind"] = "urban"

    # 5. Rows
    index_keys = spec.index_pillars
    access_of = lambda reached, w: {k: hround(100 * reached[k] / w, 1) if w else 0 for k in keys}  # noqa: E731
    quality_of = lambda rated, score: {k: hround(100 * score[k] / rated[k]) if rated[k] else None for k in keys}  # noqa: E731
    index_of = lambda a: hround(jsum(a[k] for k in index_keys) / len(index_keys), 1)  # noqa: E731
    floor = lambda w: hround(w / 1e6, 2)  # noqa: E731

    def counts_of(test) -> dict[str, int]:
        return {k: jsum(1 for s in counted if s["pillar"] == k and test(s)) for k in keys}

    attribution = "© OpenStreetMap contributors (ODbL)"
    city_rows = []
    for mi, m in enumerate(munis):
        acc = access_of(m_reached[mi], m_w[mi])
        pop = _parse_int(m["tags"].get("population"))
        row = {
            "id": m["id"], "slug": m["slug"], "name": m["name"], "county": m["region"], "wikidata": m["tags"].get("wikidata"),
            "population": {"value": pop, "source": "OpenStreetMap"} if pop else None,
            "areaKm2": hround(m["area"], 1), "homes": m_homes[mi], "units": jsum(1 for u in unit_list if u["muni"] == mi),
            "counts": counts_of(lambda s, mi=mi: s["muni"] == mi), "access": acc, "index": index_of(acc), "cycleKm": hround(cycle_m[mi], 1),
            "quality": quality_of(m_rated[mi], m_score[mi]), "rated": access_of(m_rated[mi], m_w[mi]),
            "floorKm2": floor(m_w[mi]), "floorWithout": {k: floor(m_w[mi] - m_reached[mi][k]) for k in keys},
            "center": [hround(v, 4) for v in geo.interior_point(m["polys"])],
        }
        city_rows.append(_drop_none(row))
    ranked = sorted(city_rows, key=lambda c: -c["index"])
    cities = [{**c, "rank": ranked.index(c) + 1} for c in city_rows]
    total_w = jsum(m_w)
    country = {"homes": jsum(m_homes), "cities": M, "units": U, "counts": counts_of(lambda s: True),
               "access": access_of({k: jsum(r[k] for r in m_reached) for k in keys}, total_w), "floorKm2": floor(total_w)}

    gen, pub = root / "data/generated", root / "public/data"
    (gen / "cities").mkdir(parents=True, exist_ok=True)
    (pub / "cities").mkdir(parents=True, exist_ok=True)
    _write(gen / "national.json", {"fetchedAt": fetched_at, "attribution": attribution, "license": "ODbL-1.0", "country": country, "cities": cities})
    _write(pub / f"{o.get('national_file', spec.country['id'])}.json", {
        "fetchedAt": fetched_at, "attribution": attribution,
        "cities": [{"slug": m["slug"], "name": m["name"], "index": cities[mi]["index"], "geometry": geo.outline(m["polys"], 250)} for mi, m in enumerate(munis)]})

    for mi, m in enumerate(munis):
        own = [(i, u) for i, u in enumerate(unit_list) if u["muni"] == mi]
        slugs: set[str] = set()
        rows = []
        for i, u in own:
            slug = slugify(u["name"]) or str(u["id"])
            while slug in slugs:
                slug += "-2"
            slugs.add(slug)
            acc = access_of(u_reached[i], u_w[i])
            area = geo.area_km2(u["polys"])
            pop = _parse_int(u["tags"].get("population"))
            rows.append(_drop_none({
                "id": u["id"], "slug": slug, "name": u["name"], "kind": u["kind"], "areaKm2": hround(area, 1), "homes": u_homes[i],
                "homesPerKm2": _jround(u_homes[i] / area) if area else None,
                "population": {"value": pop, "source": o.get("unit_population_source", "OpenStreetMap")} if pop else None,
                "wikidata": u["tags"].get("wikidata"), "places": sorted(place_names[i], key=collate),
                "counts": counts_of(lambda s, i=i: s["unit"] == i), "access": acc, "cycleKm": hround(cycle_u[i], 1), "index": index_of(acc),
                "quality": quality_of(u_rated[i], u_score[i]), "rated": access_of(u_rated[i], u_w[i]),
            }))
        r = sorted(rows, key=lambda x: -x["index"])
        with_rank = [{**row, "rank": r.index(row) + 1} for row in rows]
        unit_pos = {i: k for k, (i, _) in enumerate(own)}
        _write(gen / "cities" / f"{m['slug']}.json", {"fetchedAt": fetched_at, "attribution": attribution, "license": "ODbL-1.0", "city": cities[mi], "units": with_rank})
        _write(pub / "cities" / f"{m['slug']}.json", {
            "fetchedAt": fetched_at, "attribution": attribution, "cell": CELL,
            "municipality": geo.outline(m["polys"], 30),
            "units": [{"slug": row["slug"], "name": row["name"], "kind": row["kind"], "index": row["index"], "access": row["access"],
                       "quality": row["quality"], "rated": row["rated"], "geometry": geo.outline(own[k][1]["polys"], 8 if own[k][1]["kind"] == "urban" else 25)}
                      for k, row in enumerate(with_rank)],
            # As OpenStreetMap has them; `u`: position in `units`. The map applies the corrections.
            "services": [_drop_none({"p": s["pillar"], "n": s["name"], "c": [hround(s["lon"], 5), hround(s["lat"], 5)], "o": s["osm"], "u": unit_pos.get(s["unit"])})
                         for s in services if s["muni"] == mi and spec.pillars[s["pillar"]].on_map],
            # Grid cells: corner, homes, unit (position in `units`, -1 if outside every unit), priority pillars missing
            # for most of it (the pillars whose map is too incomplete to call a gap are left out).
            "gaps": [{"c": [hround(c["cx"] * CELL / geo.kx, 5), hround(c["cy"] * CELL / geo.ky, 5)], "h": c["homes"], "u": unit_pos.get(c["unit"], -1), "m": miss}
                     for c in cells.values() if c["muni"] == mi and c["homes"] >= 5
                     for miss in [[k for k in spec.priority_pillars if c["covered"][k] / c["w"] < 0.5]] if miss],
        })
    log(f"{len(services)} services in {M} municipalities, extract of {fetched_at}")
    return {"municipalities": M, "units": U, "homes": jsum(m_homes), "services": len(services), "fetched_at": fetched_at}


# ------------------------------------------------------------------------------------------------------ small


def _subunit_name(o: dict, n: str) -> str:
    s = n
    for pattern in o.get("subunit_strip", []):
        s = re.sub(pattern, "", s)
    s = s.strip()
    if o.get("subunit_number"):
        nr = re.match(o["subunit_number"]["pattern"], s)
        if nr:
            return o["subunit_number"]["format"].format(nr.group(1))
    return s


def _jround(x: float) -> int:
    """Math.round: half up."""
    return math.floor(x + 0.5)


def _parse_int(v: str | None) -> int | None:
    """parseInt / Number of a tag: the leading digits, or None."""
    m = re.match(r"\s*([+-]?\d+)", v or "")
    return int(m.group(1)) if m else None


def _drop_none(d: dict) -> dict:
    return {k: v for k, v in d.items() if v is not None}


def _date(p: Path) -> str:
    from datetime import date
    return date.fromtimestamp(p.stat().st_mtime).isoformat()


def _write(path: Path, data: Any) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
