"""The bashki that have declared Mountain Package zones (law 20/2025), as outlines from public/data/albania.json.

No outlines of the zones themselves exist yet, so the layer shows the whole bashki. Run from the tirana27 root:
python3 data/sources/paketa-e-maleve/build.py  (after npm run data, which writes albania.json).
"""
import json
from pathlib import Path

ROOT = Path(__file__).parents[3]
# Citizens.al, 20 Feb 2026, as listed in flamingo-berlin (ReformaTerritorialeView.astro).
SLUGS = ["shkoder", "puke", "kruje", "diber", "bulqize", "elbasan", "gramsh", "memaliaj", "tepelene", "gjirokaster", "konispol", "kurbin"]
SOURCE = "https://www.citizens.al/en/2026/02/20/The-mountain-package--the-E1-agreement--threatens-the-national-parks-of-the-Balkans./"

cities = {c["slug"]: c for c in json.loads((ROOT / "public/data/albania.json").read_text())["cities"]}
missing = [s for s in SLUGS if s not in cities]
assert not missing, f"not in albania.json: {missing}"
features = [{
    "type": "Feature",
    "properties": {"name": cities[s]["name"], "slug": s, "kategoria": "Bashki me zona të shpallura (Paketa e Maleve)", "burimi": SOURCE},
    "geometry": cities[s]["geometry"],
} for s in SLUGS]
text = json.dumps({"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":"))
for out in (Path(__file__).parent / "paketa-e-maleve.geojson", ROOT / "public/data/paketa-e-maleve.geojson"):
    out.write_text(text)
    print(f"{len(features)} features -> {out}")
