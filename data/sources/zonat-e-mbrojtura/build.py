"""Merge the Albanian protected areas from ../heritage into one shareable GeoJSON.

Run from the tirana27 root:  python3 data/sources/zonat-e-mbrojtura/build.py
"""
import json
from pathlib import Path

HERE = Path(__file__).parent
HERITAGE = HERE.parents[3] / "heritage" / "public" / "data" / "groups"
LAYERS = {"parqe": "Park kombëtar", "mbrojtura": "Zonë e mbrojtur", "rezervate": "Rezervat"}


def rnd(c):
    return [rnd(x) for x in c] if isinstance(c[0], list) else [round(c[0], 5), round(c[1], 5)]


def polygons(g):
    return [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]


def link(sources, label):
    return next((s["url"] for s in sources or [] if s.get("label") == label), None)


merged = {}  # name -> feature; same-name areas become one MultiPolygon
for layer, label in LAYERS.items():
    for f in json.loads((HERITAGE / f"{layer}.geojson").read_text())["features"]:
        p, g = f["properties"], f["geometry"]
        if "AL" not in (p.get("countryCodes") or []):
            continue  # Kosovo
        if not g or g["type"] not in ("Polygon", "MultiPolygon"):
            continue  # open outlines (Valbona LineStrings)
        name = p["name"].strip()
        if name.count('"') % 2:
            name += '"'
        osm = p.get("osm") or {}
        osm_url = f"https://www.openstreetmap.org/{osm['type']}/{osm['id']}" if osm else None
        if name in merged:
            m = merged[name]
            m["geometry"] = {"type": "MultiPolygon", "coordinates": polygons(m["geometry"]) + polygons(g)}
            m["properties"]["osm"] += f" {osm_url}"
            continue
        merged[name] = {
            "type": "Feature",
            "properties": {
                "name": name,
                "kategoria": label,
                "protect_class": (osm.get("tags") or {}).get("protect_class"),
                "osm": osm_url,
                "wikidata": link(p.get("sources"), "Wikidata"),
                "wikipedia": link(p.get("sources"), "Wikipedia"),
            },
            "geometry": g,
        }

features = sorted(merged.values(), key=lambda f: (list(LAYERS.values()).index(f["properties"]["kategoria"]), f["properties"]["name"]))
for f in features:
    f["geometry"]["coordinates"] = rnd(f["geometry"]["coordinates"])
# The source copy here, and the published copy the main-page map fetches.
text = json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":"))
for out in (HERE / "zonat-e-mbrojtura.geojson", HERE.parents[2] / "public" / "data" / "zonat-e-mbrojtura.geojson"):
    out.write_text(text)
    print(f"{len(features)} features -> {out}")
