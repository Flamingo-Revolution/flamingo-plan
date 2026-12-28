"""How much of each old bashki lies above 600 m, to say which are mountain ones (`malor` in profilet-bashkive.csv: half or more).

    python3 data/sources/politikat/malet.py [tile cache folder]     prints slug, share of the area above 600 m

Elevation: Terrain Tiles on AWS (terrarium, zoom 9, about 230 m a pixel; SRTM and others). Outlines: public/data/albania.json.
"""
import io, json, math, sys, tempfile, urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ZOOM, HIGH = 9, 600
cache = Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
cache.mkdir(parents=True, exist_ok=True)


def pixel(lon, lat):
    n = 256 * 2 ** ZOOM
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def tile(x, y):
    path = cache / f"{x}-{y}.png"
    if not path.exists():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png"
        path.write_bytes(urllib.request.urlopen(url, timeout=60).read())
    a = np.asarray(Image.open(io.BytesIO(path.read_bytes())).convert("RGB")).astype(float)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


cities = json.loads((Path(__file__).parents[3] / "public/data/albania.json").read_text())["cities"]
x0, y0 = (int(v // 256) for v in pixel(19.0, 42.8))
x1, y1 = (int(v // 256) for v in pixel(21.2, 39.5))
height = np.vstack([np.hstack([tile(x, y) for x in range(x0, x1 + 1)]) for y in range(y0, y1 + 1)])
for c in cities:
    g = c["geometry"]
    mask = Image.new("1", height.shape[::-1])
    draw = ImageDraw.Draw(mask)
    for polygon in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
        for i, ring in enumerate(polygon):
            draw.polygon([(px - x0 * 256, py - y0 * 256) for px, py in (pixel(*p[:2]) for p in ring)], fill=int(i == 0))
    own = height[np.asarray(mask)]
    print(c["slug"], f"{(own >= HIGH).mean():.2f}", sep=",")
