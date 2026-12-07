# Tirana27

An open-data analysis of the 24 administrative units of Bashkia Tiranë, built as the evidence base for an election
program for the 2027 local elections. Site copy is in Albanian.

It applies the method of [Locals](../locals) (OpenStreetMap extracts, counted per area into pillars, a map and data
freshness) to civic services. It uses the design language of [Revolucioni Flamingo](../flamingo-revolution-site/DESIGN.md).

## What it measures

For every residential building in the municipality, the script checks whether one service of each of seven pillars is
within walking distance (straight line). The pillars are kindergartens, schools, health, parks, play and sport, public
transport, and culture/community. Rules, distances and weights are in `src/data/pillars.ts`. A unit's access is the share of its
residential floor area (footprint × floors where mapped) that meets the condition; the index is the weighted mean of
the seven. See `/metodologjia/` for the full method and its limits.

## Pages

| Route | Content |
| --- | --- |
| `/` | Key findings, the access map (choropleth + 250 m gap grid + services), the seven pillars, ranking |
| `/njesite/` | All 24 units, cards and sortable table |
| `/njesite/<slug>/` | One unit: profile vs city average, focused map, priorities linked to the program, peers |
| `/programi/` | One measurable commitment per pillar, next to the computed evidence |
| `/metodologjia/` | Sources, rules, limitations |
| `/kontribuo/` | How to fix gaps in OpenStreetMap |

## Program text

The commitments live in `src/data/program.ts`. They are **drafts** (shown with a "Draft" tag) to be rewritten by the
team; set `status: 'final'` when agreed. Everything else on the site is computed and updates with the data.

## Running

Requires Node 22.18+ and, for refreshing data, GDAL (`ogr2ogr`).

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/
npm run data       # rebuild src/data/{units,services,gaps}.json from OpenStreetMap
```

`npm run data` downloads the Geofabrik Albania extract to `.cache/` on first run (or set `TIRANA27_PBF=/path/to.osm.pbf`,
for example to reuse the Locals cache). It takes under a minute. The generated JSON is committed so builds need no network.

## Licence

Data © OpenStreetMap contributors, ODbL 1.0: every page credits it.
