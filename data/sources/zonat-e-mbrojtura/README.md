# Zonat e mbrojtura (Albania)

`zonat-e-mbrojtura.geojson` has the outlines of 61 protected areas in Albania, in one file you can share:
15 national parks, 45 other protected areas (landscapes, natural parks, nature monuments, managed and strict
reserves) and 1 reserve.

Each feature has `name`, `kategoria`, `protect_class` (the OSM/IUCN class), `osm` (link to the OSM object),
`wikidata` and `wikipedia`.

## Source

- Outlines come from **OpenStreetMap**. You can share them under the [ODbL](https://opendatacommons.org/licenses/odbl/)
  if you credit "© OpenStreetMap contributors".
- They were taken from the heritage site (`../heritage/public/data/groups/`, files `parqe`, `mbrojtura` and
  `rezervate`; extracted September 2026).
- `build.py` rebuilds this file from those files. Run it from the repo root:
  `python3 data/sources/zonat-e-mbrojtura/build.py`. It also writes `public/data/zonat-e-mbrojtura.geojson`, the copy
  the main-page map loads.

## What build.py changes

- Keeps only areas tagged `countryCodes: AL` (removes 35 areas in Kosovo).
- Keeps only areas, not lines. This drops the 3 Valbona LineStrings; the Valbona polygon (relation 15532458) stays.
- Joins areas with the same name into one MultiPolygon (Dardhe-Xhyre, two OSM ways).
- Closes the quote in `Monument Natyre "Kurora"`.
- Rounds coordinates to 5 decimals (about 1 m).

## bashkite.csv

How much of each of the 61 municipalities lies inside a protected area (land only, overlaps counted once), written by
`bashkite.py` from these outlines. It feeds the indicator `territory.protected_share`, shown as information only.

## Not included

- **Vjosa Wild River National Park.** Heritage only has it as a point, so it needs its own outline.
- **Mountain Package zones (law 20/2025).** There are no outlines for them anywhere yet. The only data is the list of
  12 municipalities in flamingo-berlin (`ReformaTerritorialeView.astro`).
- OSM is not the official AKZM register. Check outlines against AKZM or the official decisions before using them
  for legal claims.
- Two entries need checking: `Zone Ramsar` (OSM way 200089412, no name) and `Rezervuari Rakovës`.
