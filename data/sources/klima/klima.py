"""Heat, cold and snow in each old bashki, for klima.csv.

    python3 data/sources/klima/klima.py [cache folder] [--points]     (--points: only show the places it uses)

Two points per bashki, both places on the OpenStreetMap extract (.cache/al-places.geojsonl): `qendra`, the town of that name, for heat and cold;
`fshati_i_larte`, the village that lies higher than nine in ten of the others, for the winter
of the mountains, where snow closes the roads. The snow maps of CHELSA are not used: they give no snow at all to villages of Pogradec and Pukë.
Climate: CHELSA V2.1, means of 1981-2010 at about 1 km (Karger et al. 2017, https://chelsa-climate.org): a model, not a weather station, and
older than the heat of the last years. It says where it is hotter or colder, not how many hot days there were this summer. Needs GDAL.
"""
import csv, json, math, subprocess, sys, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image
from shapely.geometry import Point, shape
from shapely.prepared import prep

ROOT = Path(__file__).parents[3]
CACHE = next((Path(a) for a in sys.argv[1:] if not a.startswith("--")), ROOT / ".cache/klima")
CACHE.mkdir(parents=True, exist_ok=True)
TILES = {}
#: Column of klima.csv → the CHELSA map: highest temperature of a day in the hottest month, lowest in the coldest (town and high village).
CHELSA = "https://os.zhdk.cloud.switch.ch/chelsav2/GLOBAL/climatologies/1981-2010/bio/CHELSA_{}_1981-2010_V.2.1.tif"
MAPS = {"max_muaji_i_nxehte": ("bio5", 0), "min_muaji_i_ftohte": ("bio6", 0), "min_fshati_i_larte": ("bio6", 1)}  # map, and 0 the town, 1 the high village
#: The seat of the bashki where the town has another name.
SEAT = {"dropull": "Jorgucat", "finiq": "Finiq", "malesi-e-madhe": "Koplik", "mat": "Burrel", "diber": "Peshkopi", "has": "Krumë", "tropoje": "Bajram Curri",
        "mirdite": "Rrëshen", "kolonje": "Ersekë", "skrapar": "Çorovodë", "devoll": "Bilisht", "kurbin": "Laç", "pustec": "Pustec", "vau-dejes": "Vau i Dejës",
        "dimal": "Dimal", "mallakaster": "Ballsh"}
#: The extract has no place tagged `city`: centres by hand, near enough for a grid of 10 km.
CITY = {"berat": (19.952, 40.706), "durres": (19.441, 41.323), "elbasan": (20.082, 41.113), "fier": (19.556, 40.724), "kamez": (19.760, 41.382),
        "korce": (20.781, 40.619), "lushnje": (19.705, 40.942), "pogradec": (20.653, 40.903), "shkoder": (19.513, 42.068), "tirane": (19.819, 41.328),
        "vlore": (19.490, 40.467), "vore": (19.655, 41.390)}


def plain(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))


def pixel(lon: float, lat: float) -> tuple[int, int]:
    n = 256 * 2 ** 11
    return int((lon + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)


def tile(xy: tuple[int, int]) -> Image.Image:
    """One of the Terrain Tiles on AWS (terrarium, zoom 11, about 60 m a pixel), as in ../politikat/malet.py."""
    path = CACHE / f"{xy[0]}-{xy[1]}.png"
    if not path.exists():
        path.write_bytes(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{xy[0]}/{xy[1]}.png", timeout=30).read())
    return Image.open(path).convert("RGB")


def above_sea(lon: float, lat: float) -> float:
    x, y = pixel(lon, lat)
    r, g, b = TILES[x // 256, y // 256].getpixel((x % 256, y % 256))
    return r * 256 + g + b / 256 - 32768


def read(name: str, spots: list) -> list[float]:
    """The map's value at each (longitude, latitude)."""
    path = CACHE / f"{name}.tif"
    if not path.exists():  # only the window of Albania
        subprocess.run(["gdal_translate", "-q", "-projwin", "19", "42.8", "21.3", "39.5", "/vsicurl/" + CHELSA.format(name), str(path)], check=True)
    info = json.loads(subprocess.run(["gdalinfo", "-json", str(path)], check=True, capture_output=True, text=True).stdout)["bands"][0]
    out = subprocess.run(["gdallocationinfo", "-valonly", "-wgs84", str(path)], input="\n".join(f"{x} {y}" for x, y in spots), check=True,
                         capture_output=True, text=True).stdout.split()
    if len(out) != len(spots) or any(float(v) == info.get("noDataValue") for v in out):
        sys.exit(f"{name}: a place has no value")
    return [float(v) * info.get("scale", 1) + info.get("offset", 0) for v in out]


cities = json.loads((ROOT / "public/data/albania.json").read_text())["cities"]
places = [json.loads(line) for line in open(ROOT / ".cache/al-places.geojsonl")]
places = [(p["properties"]["name"], p["properties"]["all_tags"].get("place"), *p["geometry"]["coordinates"][:2]) for p in places
          if p["geometry"]["type"] == "Point" and p["properties"].get("name") and p["properties"]["all_tags"].get("place") in ("city", "town", "village")]
inside = {}
for c in cities:
    area = prep(shape(c["geometry"]))
    inside[c["slug"]] = [p for p in places if area.contains(Point(p[2], p[3]))]
    if c["slug"] in CITY:
        inside[c["slug"]].append((c["name"], "city", *CITY[c["slug"]]))
flat = [(s, p) for s, ps in inside.items() for p in ps]
needed = sorted({tuple(v // 256 for v in pixel(p[2], p[3])) for _, p in flat})
with ThreadPoolExecutor(8) as pool:
    TILES.update(zip(needed, pool.map(tile, needed)))
height = [round(above_sea(p[2], p[3])) for _, p in flat]
points = {}
for c in cities:
    s, wanted = c["slug"], plain(SEAT.get(c["slug"], c["name"]))
    own = [(h, p) for (slug, p), h in zip(flat, height) if slug == s]
    seat = sorted((x for x in own if plain(x[1][0]) == wanted), key=lambda x: ("city", "town", "village").index(x[1][1]))
    if not seat:
        sys.exit(f"{s}: no place named {wanted}")
    villages = sorted(own, key=lambda x: x[0])
    points[s] = (seat[0], villages[int(0.9 * (len(villages) - 1))])


if "--points" in sys.argv:
    for s, (seat, high) in points.items():
        print(s, seat[1][0], seat[0], "|", high[1][0], high[0])
    sys.exit()
values = {c: read(m, [ps[which][1][2:] for ps in points.values()]) for c, (m, which) in MAPS.items()}
rows = [[s, seat[1][0], seat[0], round(values["max_muaji_i_nxehte"][i], 1), round(values["min_muaji_i_ftohte"][i], 1), high[1][0], high[0],
         round(values["min_fshati_i_larte"][i], 1)] for i, (s, (seat, high)) in enumerate(points.items())]
with open(Path(__file__).parent / "klima.csv", "w", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(["bashkia", "qendra", "qendra_m", "max_muaji_i_nxehte", "min_muaji_i_ftohte", "fshati_i_larte", "fshati_m", "min_fshati_i_larte"])
    w.writerows(rows)
print(len(rows), "bashki")
