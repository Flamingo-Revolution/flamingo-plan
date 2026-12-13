# Plani Flamingo

The election platform for the 2027 local elections in all 61 bashki of Albania. It began as Tirana27, an open-data
analysis of Tirana's 24 units, and now applies the same method to every municipality. Site copy is in Albanian.

It works like an app suite. The landing page describes the project and lists every city. Opening a city switches the
navbar to that city's "app": its name (a dropdown to switch to any other bashki), then **Statusi**, **Kandidatët**,
**Plani** and **Raporto**. Every city uses the same template.

It uses the method of [Locals](../locals) and the design language of
[Revolucioni Flamingo](../flamingo-revolution-site/DESIGN.md).

## Pages

| Route | Content |
| --- | --- |
| `/` | Landing: what Plani Flamingo is; who governs each bashki, with a map and a timeline of scandals and events; all 61 cities by county (filterable); ranking |
| `/<city>/` | **Statusi**: summary, who governs and who runs (links to Kandidatët), main problems (computed + from the field), access map, unit ranking |
| `/<city>/kandidatet/` | **Kandidatët**: everyone in the 2027 race and the mayor in office, with careers; positions per topic, side by side; past election results; past pledges and their outcome; documented scandals, tied to the people involved |
| `/<city>/plani27/` | **Plani27**: the city's commitments, ordered by what is most missing, then the plan per unit |
| `/<city>/plani27/<unit>/` | One unit (njësi): planned interventions, priorities from the data, profile, focused map, peers |
| `/<city>/raporto/` | **Raporto**: citizen report form (one or more categories, unit, map pin, description, optional contact), and how to fix the map |
| `/rreth/` | **Rreth nesh**: a community campaign for the 2027 local elections; what happens to reports, principles, how to help, FAQ |
| `/si-funksionon/` | How the site works, the method and its limits |
| `/raporto/` | Residents pick their city and report (map or list); `#kontribuo` is for data people: fixing OpenStreetMap, the open data |

City slugs are the municipality name without diacritics: `tirane`, `durres`, `shkoder`, `malesi-e-madhe`…
The old Tirana27 addresses (`/njesite/…`, `/programi/`) redirect to `/tirane/…`.

## What is computed and what is written

**Computed** (`npm run data`, from OpenStreetMap): for every residential building, whether one service of each of seven
pillars is within walking distance. These are kindergartens, schools, health, parks, play and sport, public transport,
and culture. Results are given per unit, city and country. Rules, distances and weights are in `src/data/pillars.ts`.
The data drives the access index, the map, the "main problems" cards and each unit's priorities.

**Written by the team**, in a public Google Sheet (one tab per kind of content, one row per item, a `qyteti` column
with the city slug on every tab; the Udhëzime tab explains it in Albanian). It works like
[flamingo-map](../flamingo-map)'s data pipeline:

- **Programi**: each city's own commitments, one row per pillar, pre-filled with the national text (`src/data/program.ts`)
  as a starting point, next to the measured access and the units to start with. A row without a title falls back to the
  national text. Rows with a new id in `shtylla` (and a label in `etiketa`) add commitments beyond the seven pillars.
- **Ndërhyrjet**: concrete interventions per unit. **Njësitë**: every unit and its slug, with an optional note.
- **Kandidatët**: the mayor in office and everyone running (`krahu`: `i yni`, `në detyrë`, `tjetër`), with an `id` that
  ties them to the rest, and former mayors and past candidates (`ish-kryetar`), kept for the history and not shown in
  the race. **Karriera**: offices held, one row each.
- **Mandatet**: who governed each bashki since 2015, one row per mandate (from, to, mayor, party, how they came to
  office), from the 2015, 2019, 2022 and 2023 elections and later changes. For 2019 the source gives only the winning
  party.
- **Skandalet**: **published only with at least one source URL**, optionally tied to `personat` (candidate ids), with a
  stage (`raportim`, `hetim`, `akuzë`, `gjykim`, `vendim`, `mbyllur`).
- **Ngjarjet**: elections and by-elections, resignations, dismissals and court rulings about who governs (`lloji`:
  `zgjedhje`, `dorëheqje`, `shkarkim`, `gjykatë`, `tjetër`), also published only with a source URL.
- **Shërbimet**: every service on the map as OpenStreetMap has it (about 6,100), one row each, where the team overrides
  OSM and rates quality. `gjendja`: blank or `funksionon`; `nuk funksionon` (closed or unusable: not counted as access,
  shown hollow on the map); `nuk ekziston` (wrong in OSM: left out). `cilësia`: `e mirë` (100), `mesatare` (60),
  `e dobët` (30), with a `shënimi` and the date `kontrolluar`. `shtylla`, `emri` and `koordinatat` (lat, lon) override
  OSM when changed. A row with an empty `osm` adds a service missing from OSM (needs `shtylla` and `koordinatat`).
  Only what differs from OSM goes into `sheets.json`, so a pre-filled row left alone changes nothing. Vocabulary in
  `src/data/quality.ts`.

**Every candidate inherits the record of their party** in their own bashki: the mandates it held there and the
documented cases about its other mayors and candidates, plus a count of its cases elsewhere. A case counts against the
party of the people it is about, or against the `partia` written on the scandal; coalitions in parentheses are ignored
and LSI counts as Partia e Lirisë. Kandidatët shows it under each candidate, apart from their own cases, and says that
it is not an accusation against them.

**Service corrections and quality.** The map applies the Shërbimet edits at every build. The access figures use them the
next time `npm run data` runs, because that needs the buildings: services that do not exist or do not work are left
out, and added ones count. Besides presence, each unit and city gets a `quality` per pillar. It is the 0–100 score of
the best rated service within walking distance of each home, averaged over the homes that reach a rated one (null if
none). `rated` is the share of homes that reach a rated service. Unrated services count for presence but not for
quality. Unit pages and the city's problem cards show quality where something is rated.

Scandals and events of every city make up the timeline on the landing page, next to a map that shows who governs each
bashki (party of the mayor), where scandals and events are, or the access index.

`npm run editorial` (`scripts/editorial.ts`) downloads each tab as CSV and writes `src/editorial/sheets.json`, which is
committed and is all the site reads. A row that cannot be read (unknown city or unit, a value outside the list, a
scandal without a URL) is skipped with a warning and the rest is kept. A missing tab or column stops the script without
changing anything. Columns marked (info) and rows whose `qyteti` starts with `#` are ignored. Links must be written out
as text (`https://…`): the CSV export drops hyperlinks behind words.

The workflow `.github/workflows/update-editorial.yml` runs it every 6 hours (or by hand from the Actions tab) and
commits `sheets.json` when it changed; skipped rows show as warnings on the run.

Setting up the sheet, once: `node scripts/editorial.ts --template` writes `.cache/plani-flamingo.xlsx`, pre-filled for
all 61 cities, including the mayor in office in each (from `scripts/editorial-seed.ts`, with sources). Import it into a
new Google Sheet, share it as "Anyone with the link: Viewer", then put its id and the
`gid` of each tab (the number after `#gid=` in the tab's URL) at the top of `scripts/editorial.ts`.
`node scripts/editorial.ts --xlsx <file>` reads a local workbook with the same tabs instead of the sheet.

The rest is still written per city in `src/editorial/cities/<slug>.ts` (copy `tirane.ts`; types and rules in
`src/editorial/types.ts`): `summary`, `comparison` (positions per topic, keyed by candidate id), `elections` (past KQZ
results) and `pledges` (past promises with an outcome), both **published only with a source URL**, and `problems`.
Every field is optional, and the page shows "në përgatitje" for anything missing.

Use `status: 'draft'` (shown as a "Draft" tag) until the text is agreed.

## Citizen reports

The site is static, so `/<city>/raporto/` POSTs JSON to `PUBLIC_REPORT_ENDPOINT` (see `.env.example`). Any service that
accepts JSON will do: a form backend, a serverless function, or a small API. The payload:

```json
{ "city": "durres", "categories": ["sherbim", "rruget"], "unit": "sukth", "place": "…", "location": { "lat": 41.3, "lon": 19.5 },
  "text": "…", "link": null, "name": null, "contact": null, "followUp": false,
  "service": { "osm": "node/123", "shtylla": "kopshte", "emri": "Kopshti nr. 12", "koordinatat": "41.32750, 19.81870",
               "gjendja": "nuk funksionon", "cilësia": "e dobët", "shënimi": "…" },
  "createdAt": "2026-12-13T18:00:00Z" }
```

A report about a service (the category `sherbim`) carries `service`, picked on the form's map: an OSM service, or a
place where one is missing (`osm: null`). Its fields are the columns of the Shërbimet tab, so once the team has checked
it, it goes into the sheet as a row (or over the existing row of that `osm`). From there it overrides OSM: the map
follows at the next build, the access and quality figures at the next `npm run data`. The endpoint can also append
these straight to a review tab of the sheet. They are not applied without review, because one report is not a check.

Without the variable, the form says it is not connected yet and cannot be submitted.

## Data

`npm run data` writes:

- `src/data/national.json`: all cities and the country (build time)
- `src/data/cities/<slug>.json`: the units of one city (build time)
- `public/data/albania.json`: municipality outlines for the national map (runtime)
- `public/data/cities/<slug>.json`: one city's unit outlines, services and 250 m gap grid, fetched by its map (runtime)

Units are the `admin_level=8` njësi administrative. Where admin_level 9 units cover a unit, they replace it (Tirana's
Njësia 1–11, Kamëz). A unit counts as urban when it belongs to such a split, has the municipality's name, or contains a
`place=town|city`.

## Running

Requires Node 22.18+ and, for refreshing data, GDAL (`ogr2ogr`).

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # static site in dist/ (~570 pages)
npm run editorial  # download the team's Google Sheet into src/editorial/sheets.json
npm run data       # rebuild the data from OpenStreetMap, ~1.5 min for the whole country
```

`npm run data` downloads the Geofabrik Albania extract to `.cache/` on first run (or set `FLAMINGO_PBF=/path/to.osm.pbf`,
for example to reuse the Locals cache). The generated JSON is committed, so builds need no network.

## Licence

Data © OpenStreetMap contributors, ODbL 1.0: every page credits it.
