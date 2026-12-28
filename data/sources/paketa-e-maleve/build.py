"""The bashki with Mountain Package zones (law 20/2025), from bashkite.csv and the areas in zonat.csv (see README.md), as outlines
from public/data/albania.json. `ha` is the sum of the zones, `pjesa` their share of the outline in %, at most 100.

The zones' own outlines are only drawings inside the decisions, so the layer shows the whole bashki. Run from the tirana27 root:
python3 data/sources/paketa-e-maleve/build.py  (after npm run data, which writes albania.json).
"""
import csv
import json
from collections import defaultdict
from math import cos, radians
from pathlib import Path

HERE = Path(__file__).parent
ROOT = Path(__file__).parents[3]

cities = {c["slug"]: c for c in json.loads((ROOT / "public/data/albania.json").read_text())["cities"]}
with open(HERE / "bashkite.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
missing = [r["slug"] for r in rows if r["slug"] not in cities]
assert not missing, f"not in albania.json: {missing}"
assert len({r["slug"] for r in rows}) == len(rows), "a bashki is listed twice"
zones, about = defaultdict(float), set()
with open(HERE / "zonat.csv", encoding="utf-8", newline="") as f:
    for z in csv.DictReader(f):
        zones[z["slug"]] += float(z["ha"])
        if z["rreth"]:
            about.add(z["slug"])
assert set(zones) == {r["slug"] for r in rows}, "zonat.csv and bashkite.csv list different bashki"


def hectares(geometry: dict) -> float:
    """The area of an outline, flat at its own latitude: within about 1% for a bashki."""
    total = 0.0
    for polygon in geometry["coordinates"] if geometry["type"] == "MultiPolygon" else [geometry["coordinates"]]:
        for i, ring in enumerate(polygon):
            flat = abs(sum(x1 * y2 - x2 * y1 for (x1, y1), (x2, y2) in zip(ring, ring[1:]))) / 2
            total += (-1 if i else 1) * flat * 111.2 ** 2 * cos(radians(sum(y for _, y in ring) / len(ring))) * 100
    return total


day = lambda iso: ".".join(str(int(x)) for x in reversed(iso.split("-")))  # noqa: E731
features = [{
    "type": "Feature",
    "properties": {"name": cities[r["slug"]]["name"], "slug": r["slug"], "kategoria": "Bashki me zona të shpallura (Paketa e Maleve)",
                   "vendimi": ", ".join(x for x in (r["vendimi"], day(r["data"])) if x), "shtuar": day(r["shtuar"]) if r["shtuar"] else "",
                   "ha": round(zones[r["slug"]]), "rreth": r["slug"] in about,
                   "pjesa": min(100, round(100 * zones[r["slug"]] / hectares(cities[r["slug"]]["geometry"]), 1)), "burimi": r["url"]},
    "geometry": cities[r["slug"]]["geometry"],
} for r in rows]
text = json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":"))
for out in (HERE / "paketa-e-maleve.geojson", ROOT / "public/data/paketa-e-maleve.geojson"):
    out.write_text(text, encoding="utf-8")
    print(f"{len(features)} features -> {out}")
