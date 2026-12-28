"""How much of each municipality (the 61 of before the 2026 reform) lies inside a protected area: writes bashkite.csv.

Run from the tirana27 root (needs shapely):  python3 data/sources/zonat-e-mbrojtura/bashkite.py
Land only: the municipal borders stop at the shore. Areas that overlap count once.
Too low by a few percent where OpenStreetMap has no outline: the Vjosa park (Vlorë to Përmet).
Himarë stays empty: its own national park, Porto Palermo, has no outline, and zero would be false.
"""
import csv
import json
import math
from pathlib import Path

from shapely.geometry import shape
from shapely.ops import transform, unary_union

HERE = Path(__file__).parent
UNITS = HERE.parents[2] / "public/data/katalogu/njesite"


UNKNOWN = {"himare"}


def flat(s):
    """Degrees to km, close enough for shares at this size."""
    return transform(lambda x, y: (x * 111.32 * math.cos(math.radians(41.1)), y * 111.07), s)


areas = [(f["properties"]["name"], flat(shape(f["geometry"])).buffer(0)) for f in json.loads((HERE / "zonat-e-mbrojtura.geojson").read_text())["features"]]
rows = []
for file in sorted(UNITS.glob("*.geojson")):
    land = unary_union([flat(shape(f["geometry"])).buffer(0) for f in json.loads(file.read_text())["features"]])
    inside = sorted(((a.intersection(land).area, name) for name, a in areas), reverse=True)
    whole = unary_union([a for _, a in areas]).intersection(land).area
    rows.append([file.stem, f"{land.area:.1f}", "" if file.stem in UNKNOWN else f"{whole:.1f}", ";".join(n for km, n in inside if km >= 0.5)])
with (HERE / "bashkite.csv").open("w", encoding="utf-8", newline="") as f:
    csv.writer(f, lineterminator="\n").writerows([["bashkia", "siperfaqja_km2", "e_mbrojtur_km2", "zonat"], *rows])
print(f"bashkite.csv: {len(rows)} municipalities")
