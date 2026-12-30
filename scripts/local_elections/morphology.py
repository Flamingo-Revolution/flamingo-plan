"""Built form of each administrative unit: what kinds of area it is made of. A draft.

    python3 scripts/local_elections/morphology.py [--city tirane] [--repo .]

The city is cut into 200 m cells. Every cell with a building gets one of six types by the plain rules in `classify`, first match
wins, and a unit is described by its mix of types, so that a unit with blocks and villages is not averaged into neither.

Sources, kept in .cache/morfologjia/<city>/ (delete to refresh; needs GDAL, shapely and numpy):
    OpenStreetMap      buildings, floors, streets (the extract in .cache/pikat/), ODbL 1.0
    Microsoft          building footprints from satellite images, CDLA Permissive 2.0: added only where OSM has no building
    WSF3D (DLR)        average building height on a 90 m grid, CC BY 4.0. HEIGHTS ARE FROM 2011-2013: later towers are missing
                       unless OSM has their floors

Writes to scripts/artifacts/albania/morphology/: <city>-zonat.csv (cells) and <city>-njesite.csv (units), for checking,
and to data/generated/morphology/<city>.json what /metodologjia/profilet/njesite/ shows.
All thresholds are ours and unconfirmed.
"""
from __future__ import annotations

import argparse
import collections
import csv
import gzip
import json
import math
import re
import subprocess
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
from pathlib import Path

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import box, shape

CELL = 200  # m
MIN_M2 = 20  # smaller footprints are sheds and noise
KY = 111132.0
MS_INDEX = "https://bfppub.blob.core.windows.net/%24web/2026-11-12/dataset-links.csv"
WSF3D = "/vsicurl/https://download.geoservice.dlr.de/WSF3D/files/global/WSF3D_V02_BuildingHeight.tif"

TYPES = {  # id: (name, colour, rule in words)
    "qender": ("Qendër e dendur", "#0f4a96", "ndërtesa të larta që zënë të paktën 30% të zonës"),
    "pallate": ("Pallate", "#257de0", "ndërtesa të larta e të mëdha, me hapësirë mes tyre"),
    "shtepi": ("Shtëpi të dendura", "#84b9f3", "ndërtesa të ulëta që zënë të paktën 15% të zonës"),
    "shperndara": ("Shtëpi të shpërndara", "#f2a600", "më pak se 8 ndërtesa në zonë"),
    "fshat": ("Fshat", "#008a17", "8 ndërtesa a më shumë, por me shumë tokë të lirë mes tyre"),
    "hangare": ("Hangarë dhe magazina", "#e24d8b", "gjysma e sipërfaqes së ndërtuar është në godina mbi 1.000 m²"),
}
OPEN = "hapur"  # nearly empty cell inside the city: park, square, river. Not a type, left out of the mix
URBAN = ("qender", "pallate", "shtepi")
RULES = {"shed": 0.5, "shed_max_height": 12.0, "tall": 9.0, "tall_share": 0.4, "centre": 0.30, "blocks": 0.08, "large": 0.5,
         "dense": 0.15, "village": 8}

NOT_BUILDINGS = {"roof", "greenhouse", "ruins", "construction"}
CIVIC = {"school", "university", "college", "hospital", "kindergarten", "church", "mosque", "stadium", "government", "public", "civic"}
STREETS = {"trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street"}


def classify(c: dict, r: dict = RULES) -> str:
    """c: n buildings, cover (share of the cell under buildings), height (m, by footprint), tall / shed / large (shares of footprint)."""
    tall = c["height"] >= r["tall"] or c["tall"] >= r["tall_share"]
    if c["shed"] >= r["shed"] and c["height"] < r["shed_max_height"] and c["tall"] < r["tall_share"]:
        return "hangare"
    if tall and c["cover"] >= r["centre"]:
        return "qender"
    if tall and c["cover"] >= r["blocks"] and c["large"] >= r["large"]:
        return "pallate"
    if c["cover"] >= r["dense"]:
        return "shtepi"
    return "fshat" if c["n"] >= r["village"] else "shperndara"


def classify_all(cells: dict, r: dict = RULES) -> dict:
    types = {k: classify(c, r) for k, c in cells.items()}
    out = dict(types)
    for (x, y), t in types.items():
        if t in ("fshat", "shperndara") and cells[x, y]["cover"] < r["blocks"]:
            around = [types.get((x + i, y + j)) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j]
            if sum(a in URBAN for a in around) >= 5:
                out[x, y] = OPEN
    return out


# --- sources

def quadkeys(b: tuple) -> set[str]:
    n = 512
    tile = lambda lon, lat: (int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n))  # noqa: E731
    (x0, y0), (x1, y1) = tile(b[0], b[3]), tile(b[2], b[1])
    return {"".join(str((x >> i & 1) + 2 * (y >> i & 1)) for i in range(8, -1, -1)) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}


def fetch(root: Path, cache: Path, b: tuple) -> list[Path]:
    cache.mkdir(parents=True, exist_ok=True)
    pbf, conf = root / ".cache/pikat/albania-latest.osm.pbf", root / "scripts/local_elections/osmconf.ini"

    def osm(name: str, layer: str, where: str) -> None:
        out = cache / name
        if not out.exists():
            tmp = out.with_suffix(".part")
            tmp.unlink(missing_ok=True)
            subprocess.run(["ogr2ogr", "-q", "-f", "GeoJSONSeq", "-lco", "RS=NO", "-oo", f"CONFIG_FILE={conf}", "--config",
                            "OSM_MAX_TMPFILE_SIZE", "2000", "-spat", *map(str, b), "-where", where, str(tmp), str(pbf), layer], check=True)
            tmp.rename(out)

    def height() -> None:
        if (cache / "height.bin").exists():
            return
        window = ["-projwin", *(str(round(v, 4)) for v in (b[0] - .01, b[3] + .01, b[2] + .01, b[1] - .01))]
        tif, part = cache / "height.tif", cache / "height.part"
        # Two steps: written straight to ENVI from the server, the window comes out empty.
        subprocess.run(["gdal_translate", "-q", "--config", "GDAL_DISABLE_READDIR_ON_OPEN", "EMPTY_DIR", *window, WSF3D, str(tif)], check=True)
        subprocess.run(["gdal_translate", "-q", "-of", "ENVI", str(tif), str(part)], check=True)
        part.rename(cache / "height.bin")

    def microsoft() -> list[Path]:
        have = sorted(cache.glob("ms-*.gz"))
        if have:
            return have
        with urllib.request.urlopen(MS_INDEX, timeout=60) as f:
            rows = [r for r in csv.DictReader(f.read().decode().splitlines()) if r["QuadKey"] in quadkeys(b) and r["Location"] == "Albania"]

        def get(r: dict) -> Path:
            with urllib.request.urlopen(r["Url"], timeout=120) as f:
                data = f.read()
            (cache / f"ms-{r['QuadKey']}.part").write_bytes(data)
            return (cache / f"ms-{r['QuadKey']}.part")
        with ThreadPoolExecutor(4) as pool:
            return [p.rename(p.with_suffix(".gz")) for p in list(pool.map(get, rows))]

    with ThreadPoolExecutor(4) as pool:
        jobs = [pool.submit(osm, "buildings.jsonl", "multipolygons", "building IS NOT NULL"),
                pool.submit(osm, "streets.jsonl", "lines", "highway IS NOT NULL"), pool.submit(height)]
        ms = pool.submit(microsoft)
        for j in jobs:
            j.result()
        return ms.result()


def project(g, kx: float):
    return shapely.transform(g, lambda a: a * np.array([kx, KY]))


def read(job: tuple) -> tuple:
    path, b, kx = job
    geoms, tags = [], []
    with (gzip.open(path, "rt") if path.suffix == ".gz" else open(path)) as f:
        for line in f:
            d = json.loads(line)
            c = d["geometry"]["coordinates"]
            while isinstance(c[0], list):
                c = c[0]
            if b[0] < c[0] < b[2] and b[1] < c[1] < b[3]:
                geoms.append(shape(d["geometry"]))
                t = d["properties"].get("all_tags") or {}
                tags.append({k: t[k] for k in ("building", "building:levels", "amenity", "highway") if k in t})
    return shapely.to_wkb(project(np.array(geoms, dtype=object), kx)), tags


def heights(cache: Path, x, y, kx: float):
    head = (cache / "height.hdr").read_text()
    size = lambda k: int(re.search(rf"{k}\s*=\s*(\d+)", head)[1])  # noqa: E731
    lon, lat, dx, dy = [float(v) for v in re.search(r"map info = \{(.*?)\}", head)[1].split(",")[3:7]]
    grid = np.fromfile(cache / "height.bin", "<i2").reshape(size("lines"), size("samples")) / 10
    return np.maximum(grid[((lat - y / KY) / dy).astype(int), ((x / kx - lon) / dx).astype(int)], 0)


def floors(t: dict) -> int:
    m = re.match(r"\d+", t.get("building:levels", ""))
    return int(m[0]) if m else 0


# --- the profiles

def build(root: Path, city: str) -> tuple:
    feats = json.loads((root / f"public/data/katalogu/njesite/{city}.geojson").read_text())["features"]
    lonlat = [shapely.make_valid(shape(f["geometry"])) for f in feats]
    b = tuple(float(v) for v in shapely.total_bounds(lonlat))
    kx = 111320 * math.cos(math.radians((b[1] + b[3]) / 2))
    cache = root / ".cache/morfologjia" / city
    ms = fetch(root, cache, b)
    with Pool(5) as pool:
        got = pool.map(read, [(p, b, kx) for p in (cache / "buildings.jsonl", cache / "streets.jsonl", *ms)], chunksize=1)
    osm, streets = (shapely.make_valid(shapely.from_wkb(got[0][0])), shapely.from_wkb(got[1][0]))
    sat = shapely.make_valid(shapely.from_wkb(np.concatenate([g[0] for g in got[2:] if len(g[0])])))
    seen = np.zeros(len(sat), bool)
    seen[STRtree(osm).query(sat, predicate="intersects")[0]] = True
    geom = np.concatenate([osm, sat[~seen]])
    tags = got[0][1] + [{}] * int((~seen).sum())

    area, centre = shapely.area(geom), shapely.centroid(geom)
    x, y = shapely.get_x(centre), shapely.get_y(centre)
    kind = [t.get("building", "") for t in tags]
    level = np.array([floors(t) for t in tags])
    height = np.where(level > 0, level * 3.0, heights(cache, x, y, kx))
    civic = np.array([k in CIVIC or t.get("amenity") in CIVIC for k, t in zip(kind, tags)])
    blocks = np.array([k == "apartments" for k in kind]) | (level >= 4)
    use = (area >= MIN_M2) & ~np.isin(kind, list(NOT_BUILDINGS))

    units = [project(g, kx) for g in lonlat]
    of = np.full(len(geom), -1)
    for u, i in zip(*STRtree(centre).query(units, predicate="contains")):
        if use[i] and of[i] < 0:  # a building on a doubtful border counts once
            of[i] = u
    members = collections.defaultdict(list)
    for i in np.flatnonzero(of >= 0):
        members[int(x[i] // CELL), int(y[i] // CELL)].append(i)
    cells = {}
    for k, v in members.items():
        a = area[v]
        s = a.sum()
        cells[k] = {"n": len(v), "cover": s / CELL**2, "height": (a * height[v]).sum() / s, "tall": a[blocks[v]].sum() / s,
                    "shed": a[(a >= 1000) & ~civic[v] & ~blocks[v]].sum() / s, "large": a[a >= 250].sum() / s, "median": float(np.median(a))}
    types = classify_all(cells)

    keys = list(cells)
    boxes = np.array([box(i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL) for i, j in keys])
    land = [collections.Counter() for _ in units]  # m² of each type inside the unit
    for u, i in zip(*STRtree(boxes).query(units, predicate="intersects")):
        if any(of[m] == u for m in members[keys[i]]):
            land[u][types[keys[i]]] += shapely.area(shapely.intersection(boxes[i], units[u]))

    drive = np.array([t.get("highway") in STREETS for t in got[1][1]])
    degree = collections.Counter()
    every = [np.round(shapely.get_coordinates(g), 1) for g in streets]
    for pts in every:
        for j, p in enumerate(map(tuple, pts)):
            degree[p] += 1 if j in (0, len(pts) - 1) else 2
    lines, ends = streets[drive], [e for e, d in zip(every, drive) if d]
    mid = shapely.line_interpolate_point(lines, 0.5, normalized=True)
    inside = STRtree(mid).query(units, predicate="contains")

    rows = []
    for u, f in enumerate(feats):
        mine = np.flatnonzero(of == u)
        w = inside[1][inside[0] == u]
        built = sum(v for t, v in land[u].items() if t != OPEN)
        tips = [degree[tuple(e)] == 1 for i in w for e in (ends[i][0], ends[i][-1])]
        rows.append({
            "njesia": f["properties"]["njesia"], "lloji": f["properties"]["lloji"], "km2": round(units[u].area / 1e6, 2),
            "ndertesa": len(mine), "mungojne_ne_osm": round(100 * float((mine >= len(osm)).mean())),
            "e_banuar": round(100 * (built + land[u][OPEN]) / units[u].area), "ndertesa_per_ha": round(len(mine) / (built / 1e4), 1),
            "mbulimi": round(100 * area[mine].sum() / built, 1), "ndertesa_mesatare_m2": round(float(np.median(area[mine]))),
            "rruge_pa_krye": round(100 * sum(tips) / max(1, len(tips))), "rruge_km": round(shapely.length(lines[w]).sum() / 1000, 1),
            **{t: round(100 * land[u][t] / built, 1) for t in TYPES}})
    return feats, cells, types, rows, kx


def sensitivity(cells: dict) -> dict[str, float]:
    """% of the cells that change type when one threshold moves by 20% either way: the worse of the two."""
    base = classify_all(cells)
    out = {}
    for k, v in RULES.items():
        moved = [classify_all(cells, {**RULES, k: v * f}) for f in (0.8, 1.2)]
        out[k] = max(100 * sum(m[c] != base[c] for c in base) / len(base) for m in moved)
    return out


def sentence(r: dict) -> str:
    top = [(t, r[t]) for t in sorted(TYPES, key=lambda t: -r[t]) if r[t] >= 10][:3]
    part = [f"{TYPES[t][0].lower()} ({math.floor(v + .5)}%)" for t, v in top]
    return "Kryesisht " + part[0] + (", me " + " dhe ".join(part[1:]) if part[1:] else "") + "."


def site(city: str, feats: list, cells: dict, types: dict, rows: list[dict], kx: float) -> dict:
    """What the page draws, in metres on the grid of the cells, y downwards."""
    def outline(g) -> str:
        g = shapely.simplify(project(shape(g), kx), 25)
        return "".join("M" + "L".join(f"{px:.0f} {-py:.0f}" for px, py in ring.coords) + "Z"
                       for p in shapely.get_parts(g) if p.geom_type == "Polygon" for ring in (p.exterior, *p.interiors))
    order = [*TYPES, OPEN]
    return {
        "city": city, "cell": CELL, "types": [{"id": k, "label": v[0], "color": v[1], "rule": v[2]} for k, v in TYPES.items()],
        "units": [{**r, "fjali": sentence(r), "d": outline(f["geometry"])} for r, f in zip(rows, feats)],
        # x, y, type (its place in `types`; one past the end = open space in the city), buildings, % of the cell under buildings
        "cells": [[i, j, order.index(types[i, j]), c["n"], round(100 * c["cover"])] for (i, j), c in sorted(cells.items())],
    }


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--city", default="tirane")
    p.add_argument("--repo", type=Path, default=Path("."))
    a = p.parse_args()
    root = a.repo.resolve()
    feats, cells, types, rows, kx = build(root, a.city)
    out = root / "scripts/artifacts/albania/morphology"
    out.mkdir(parents=True, exist_ok=True)
    with open(out / f"{a.city}-njesite.csv", "w", newline="") as f:
        w = csv.DictWriter(f, rows[0])
        w.writeheader()
        w.writerows(rows)
    with open(out / f"{a.city}-zonat.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["lon", "lat", "lloji", *next(iter(cells.values()))])
        for (i, j), c in sorted(cells.items()):
            w.writerow([round((i + .5) * CELL / kx, 5), round((j + .5) * CELL / KY, 5), types[i, j], *(round(float(v), 2) for v in c.values())])
    public = root / "data/generated/morphology"
    public.mkdir(parents=True, exist_ok=True)
    text = json.dumps(site(a.city, feats, cells, types, rows, kx), ensure_ascii=False, separators=(",", ":"))
    new = public / f".{a.city}.json.tmp"  # whole or not at all, as put() in spec.py; this file runs outside the package
    new.write_text(text + "\n", encoding="utf-8")
    new.replace(public / f"{a.city}.json")
    print(len(cells), "cells", dict(collections.Counter(types.values()).most_common()))
    print("cells that change type when a threshold moves 20%:", {k: f"{v:.1f}%" for k, v in sensitivity(cells).items()})
    for r in rows:
        print(f"{r['njesia']:12} {r['ndertesa']:5} buildings, {r['mungojne_ne_osm']:2}% not in OSM | {sentence(r)}")


if __name__ == "__main__":
    main()
