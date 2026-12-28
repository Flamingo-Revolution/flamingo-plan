# Points of interest by type of use (OpenStreetMap)

What stands where in every bashki, grouped by type of use, to read the local economy: trade, food, offices, vehicle
services, lodging, production, storage, extraction. Schools, health, institutions and culture are counted too but are not
part of `ekonomi`.

```sh
python3 data/sources/ekonomia/build.py   # INSTAT's business register, used as the check
python3 data/sources/pikat/build.py      # needs ogr2ogr and shapely; about a minute
```

- **Source:** Geofabrik extract of Albania, downloaded 27 December 2026 into `.cache/pikat/` (delete it to refresh).
  © OpenStreetMap contributors, ODbL. It is newer than the extract behind the access index (28 September 2026).

| File | One row per | Holds |
| --- | --- | --- |
| `kategorite.csv` | subtype | the group, its occupancy class (International Building Code), the OSM tags counted, the national count |
| `bashkite.csv` | bashki (61) | counts per group, share of each group in the economy, specialisation, mapped land and buildings, coverage check |
| `njesite.csv` | administrative unit | counts per group |
| `zonat.geojson` | 500 m cell | the kind of area: commercial, food and drink, tourist, industrial, extraction, mixed … |

## Method

- **One object, one group.** The rules are at the top of `build.py`, first match wins. A hotel with a restaurant is lodging.
  Occupancy classes follow the International Building Code where one fits; bars, vehicle services and extraction are kept
  apart because they say more about the economy. The assignment is ours, not an official one.
- **Duplicates:** the same name and group within 100 m, or a nameless area and point of the same subtype, count once.
- **`specializimi`:** groups whose share of the bashki's economic points is at least 1.5 times the national share, with 10
  points or more. The number is the ratio.
- **`zonat.geojson`:** a cell is industrial when a quarter or more of it is mapped as industrial land; otherwise it needs 5
  economic points, and takes the kind that makes up at least half of them, or `e-perzier`. The thresholds are ours.
- **Not counted:** ATMs, parking, bus stops, benches, vacant shops, solar panels, storage tanks.

## Limits

- **OpenStreetMap is mapped unevenly, so counts and `ekonomi_per_1000` do not rank cities.** `pika_per_100_ndermarrje`
  (economic points without extraction, per 100 enterprises in INSTAT's register) shows how complete the map is. It is a
  guide, not a percentage: one enterprise can have several shops, and many have none on the street. Compare shares, or use
  `../ekonomia/ndermarrjet.csv` for levels.
- Where few points are mapped, shares move a lot with each one.
- Production and storage are badly under-mapped as points. Read `toke_industriale_km2`, `ndertesa_industriale` and
  `ndertesa_magazina` with them; 94% of buildings in OSM have no type, so these are minimums too.
- `nxjerrje` counts single oil wells, active or not.
