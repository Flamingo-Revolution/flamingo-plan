# Plani Flamingo

The election platform for the 2027 local elections in all 61 bashki of Albania. It began as Tirana27, an open-data
analysis of Tirana's 24 units, and now applies the same method to every municipality. Site copy is in Albanian.

It works like an app suite. The landing page describes the project and lists every city. Opening a city switches the
navbar to that city's "app": its name (a dropdown to switch to any other bashki), then **Situata**, **Kandidatët**,
**Plani** and **Raporto**. Every city uses the same template.

It uses the method of [Locals](../locals) and the design language of
[Revolucioni Flamingo](../flamingo-revolution-site/DESIGN.md).

## Pages

| Route | Content |
| --- | --- |
| `/` | Landing: what Plani Flamingo is; who governs each bashki; a timeline of scandals and events; all 61 cities by county (filterable); ranking; **Mbështetësit** (`#mbeshtetesit`): the parties and movements invited to take the plan into their programme, each "E ftuar" until it accepts (edit `src/data/endorsers.ts`: set `accepted` and `source`) |
| `/<city>/` | **Situata**: summary; **Kartat**, the city's share cards in rows (at a glance · what is missing · who governs), each with its sources, a download and a share button; access map; unit ranking |
| `/<city>/kartat/<id>.png` | One share card, 1080 × 1350 (Instagram 4:5), built at build time from the same tree as the HTML card (`src/cards/`); the cover card is the city's `og:image` |
| `/<city>/kandidatet/` | **Kandidatët**: everyone in the 2027 race and the mayor in office, with careers; positions per topic, side by side; past election results; past pledges and their outcome; documented scandals, tied to the people involved |
| `/<city>/programi/` | **Plani27**: first the city's local points (*Vetëm në …*, issues no other bashki has, each linking to its vote on /rekomandimet/); then the standard points of the catalogue, ordered by what is most missing; then the plan per unit |
| `/<city>/programi/<unit>/` | One unit (njësi): planned interventions, priorities from the data, profile, focused map, peers |
| `/<city>/raporto/` | Four forms, quickest first. **Raporto** (open): a box of text, an optional place and location. **Raporto me detaje** (`#raporto-me-detaje`, folded): categories, unit, map pin, description, link, optional contact; `?at=lat,lon` / `?njesia=` from /harta/ open it. Residents' reports are published on /harta/ after review. **Kontribuo** (`#kontribuo`, folded), for experts: a fact and its source, with name, email and role (never published). **Kontribuo me detaje** (`#kontribuo-me-detaje`, folded): check a service (state, quality, date, how verified, source) or add general information (scandal, event, mandate, promise, problem, correction; source required); changes the data and the indices after review. `?osm=<id>` opens it on a service, as linked from service pins on /harta/ |
| `/<city>/kontribuo/` | Redirects to `/<city>/raporto/#kontribuo-me-detaje`, keeping `?osm=` / `?at=` |
| `/zgjedhjet/` … | **Zgjedhjet** (a navbar menu; one component, `src/components/Elections.astro`, with a `view` per page): the 2027 elections as a whole, and where election news is posted. **Situata27** (`/zgjedhjet/`): the updates, who holds the 61 bashki, all 61 races and everyone running. **Historiku** (`/zgjedhjet/historiku/`): every cycle since 2000 and who held each bashki. **Të ndryshueshëm** (`/zgjedhjet/te-ndryshueshem/`): the swing index. Old `#historia` / `#lekundja` links are sent on. In detail: First the updates: the Ngjarjet tab (elections, resignations, dismissals, rulings), newest first, so a new row there is a new update at the next build. Then every local election since 2000 (date, turnout, mayoralties won by each side, what happened) and who held each of the 61 bashki in every cycle, from 2000 to today. Before 2015 a bashki was several units (a town and komuna, today's njësi): a cell shows the mayor of its main town and how all its old units voted; after 2015, the mayor (Mandatet tab) and the council seats per side. All of it is in three CSV files in `data/elections/` (elections, mayors before 2015, councils after), which anyone can fix in a spreadsheet; its README, in Albanian, explains each column and the rules. A malformed row stops the build with its file and line. The first import came from the KQZ results of 2003 and 2007 and the Wikipedia tables of 2011–2023, by `scripts/history-units.py` and `scripts/history-councils.py` (their headers say which files to download); they will not replace a CSV without `--overwrite`, since the files are now edited by hand. Then how many bashki each side won in 2015, 2019 and 2023 and holds today; all 61 races in one table (mayor, since when their side holds it, challengers, documented cases), filterable by party and by "changed hands"; everyone running, grouped by bashki (a mayor in office counts as running unless `running` is `nuk-kandidon`) Last, the **swing index** (`src/data/swing.ts`): how open each bashki's 2027 race looks for an independent, 0–100, the equal mean of four parts shown side by side: how often it changed hands since 2003 (2019, boycotted, left out), how close the 2023 council was, the share of 2023 council seats outside PS and PD, and documented cases plus disruptions since May 2023 (capped at 3). An indicator from the site's data, not a forecast; a fix in `keshillat.csv` changes it at the next build. |
| `/rekomandimet/` | **Rekomandimet** (first in the navbar): every proposal on one board, a row each: the catalogue's standard points and every city's local points, with their EU frameworks, Flamingo principles and how many bashki each applies to (in scope on their Programi page). Filter standard / local, search, sort by reach or votes. Pro / Kundër votes go to the Apps Script (`POST { type: 'vote', id, vote }`, a row of the Votat tab of the reports workbook, created on the first vote) and the totals are read live (`GET ?votes=1`); one vote per proposal per browser, so an indicator, not a poll |
| `/fushata/plani/` | **Plani** (navbar **Fushata** menu, group *Fushatë komunitare*, `/fushata/` redirects here): the campaign plan step by step, in seven phases (message and materials, people, volunteer guide, field work, media, money and the law, election day); each step is marked Gati / Pjesërisht / Mungon and links to where the site already covers it. The list is the `phases` array in the page |
| `/fushata/vullnetaret/` | **Vullnetarët** (Fushata menu): the call for volunteers; says Plani27 is a community effort, lists the roles (door to door, social media, events, city team, map and data, election observers), links to Ekspertët, and sends people to the Flamingo Discord to join |
| `/fushata/materiale/` | **Materiale** (Fushata menu): the materials editor (`src/components/MaterialEditor.astro`, `material-editor.ts`). 1. pick a bashki of the 2027 map, 2. pick a material of `catalogue` (`src/materials/materials.ts`), 3. change its texts, 4. download. The preview and the file (PDF for print, 300 dpi with 3 mm bleed and TrimBox / BleedBox; PNG for screens) are drawn in the browser by `src/materials/client.ts`. The choice is kept in the address (`?bashkia=<slug>&material=<id>`); edits are kept in the browser, per bashki. Below: the identity (logos, colours, fonts) |
| `/<city>/materialet/` | Redirects to the editor with that bashki chosen |
| `/rreth/` | **Rreth Plani27** (Info menu): a community campaign for the 2027 local elections; what it does, what happens to reports, principles, how to help, FAQ |
| `/metodologjia/` | **Metodologjia** (Info menu): how the site works, the method and its limits |
| `/ekspertet/` | **Ekspertët** (not in the navbar; linked from Vullnetarët and Rreth): a call for experts to help write and check the Programi; joining is on the Flamingo Discord (`DISCORD` in the page) |
| `/raporto/` | Residents pick their city and report (map or list); `#ekspertet` sends experts to their city's Kontribuo forms. Old `#kontribuo` links are sent on to `/te-dhenat/#openstreetmap` |
| `/te-dhenat/` | **Të dhënat e hapura** (Info → Metodologjia): the sources and how to improve or reuse them. OpenStreetMap (how to edit and where mapping is thin), ASIG facility layers (download pending account access), INSTAT municipal education and aggregate health indicators, citizen reports, KQZ, Open Data Albania (coming soon), then the downloads and the licence. `/kontribuo/` redirects here |
| `/harta/` | **Harta**: everything on one full-screen workspace map (as flamingo-map). The bashki coloured by who governs, scandals and events, or the access index; citizen reports as a bubble per bashki (count, coloured by status) and pins when zoomed in; for the selected bashki, its njësi and its services. A floating panel holds the layers, the profile of the selected bashki (mayor, index per pillar, scandals and events, links) and the feed of reports. Street, satellite (Esri), satellite with labels and topographic base maps. `?bashkia=<slug>` opens one bashki, `#r-<id>` one report. Last item of the navbar's **Motivimi** menu |
| `/flamingot/` | **Flamingot** (Motivimi): the 2026 Flamingo Revolution that Plani27 grew out of, on one page: the protests day by day with coverage (`src/data/protests.ts`, `#protestat`); the demands, kept in step with flamingo-revolution-site (`#kerkesat`); every documented scandal in the 61 bashki, newest first, with counts by stage and by bashki (`#skandalet`); and the bridge to Plani27 (`#plani27`). `/protestat/` and `/skandalet/` redirect to their section |
| `/problemet/` | **Problemet** (Motivimi): the published citizen reports as a list, filterable by status, topic and bashki; each opens on /harta/. Examples are shown, marked, until a real one is published. `/raportime/`, `/raportimet/` and `/problematikat/` redirect here |
| `/data/harta.json` | What the map shows per bashki: mayor, index, scandals, events, service corrections, reports |
| `/data/raportime.json` | The published reports as open data, built from the Raportimet tab of the reports workbook |

City slugs are the municipality name without diacritics: `tirane`, `durres`, `shkoder`, `malesi-e-madhe`…
The old Tirana27 addresses (`/njesite/…`, `/programi/`) redirect to `/tirane/…`.

## Campaign materials (`src/materials/`)

- `kit.ts`: what every material shares: formats (A3, A4, A5, DL, A4 sheet, post, square, story, cover), the palette, the page frame, type, logo, QR, and the editable text fields with their defaults (`textFields`, `defaultTexts`).
- `facts.ts`: a city's facts (name, score, rank, what it lacks, three proposals), computed at build time and sent to the editor as JSON.
- `designs/<id>.ts`: one file per material, a function from the city's facts and texts to its pages, or, for a text material such as the pinned post (`postimi-fiksuar.ts`), to its text, shown with a copy button.
- `materials.ts`: `catalogue`, one entry per material (group, name, how to print, where used, `design` or `text`, `checked`). The editor reads only this.
- `client.ts` and `pdf.ts`: draw a material in the browser (satori, then a canvas) and put the pages in a PDF of the exact size.

Nothing is built per city. To add a material (a new leaflet, a sticker sheet, a story…): draw it in `designs/`, list it in `designs/index.ts`, add an entry to `catalogue`. It shows as *Prova* until you set `checked: true` after checking it on paper. An entry without `design` or `text` is listed as *Në përgatitje*.

## Planifikojmë (planning board)

**`/planifikojme/`** (navbar: Fushata → Harta; `/board/` redirects here) is the planning map in the browser, built with MapLibre and Terra Draw: pick a bashki of
the 2027 map (`?bashkia=<slug>`) and draw points, lines, areas, rectangles, circles or freehand shapes, in a colour,
each with an optional note shown on the map. Under it lies satellite, satellite with names, the street map or nothing,
and the city's data from `/data/cities/<slug>.json` as layers (border, njësi, names, cells without services, each
pillar's services), each shown or hidden from the Shtresat fold; the protected areas and the Mountain Package bashki
can be laid over them too, and Politika colours the map by one election layer (from the same data as `/zgjedhjet/`):
over every bashki the mayor's party, the 2023 council majority, the 2027 swing index or the documented scandals; over
the njësi of the open bashki, who won each old unit in 2011, 2007 or 2003. A click on a shape says what it is. While a Politika layer is on, the
service cells are hidden (their red reads as PS) and come back when it is off. A picked drawing is measured (area, length, or coordinates), and for an area the panel counts
the cells without services inside it, the services most often missing there, and each pillar's services inside. The
page looks like `/harta/`: one small panel floats at the top left and folds into a "Planifikojmë" button. Drawings are in real
coordinates and stay when another bashki is opened. Nothing is stored: they are downloaded as GeoJSON (with their area
or length, and opened again with ⤒) or as a picture.

## What is computed and what is written

**Computed** (`npm run data`, from OpenStreetMap): for every residential building, whether one service of each of seven
pillars is within walking distance. These are kindergartens, schools, health, parks, play and sport, public transport,
and culture. Results are given per unit, city and country. Rules, distances and weights are in `src/data/pillars.ts`.
The data drives the access index, the map, the "main problems" cards and each unit's priorities.

### Three layers

| Layer | Where | Who writes it | What it holds |
| --- | --- | --- | --- |
| 1. Index | OpenStreetMap, processed beforehand by `npm run data` | nobody: computed | every service, building and unit; the access figures |
| 2. Reports | **reports workbook**, a private Google Sheet that the Apps Script creates | the open forms on `/<city>/raporto/`; the team reviews each row | Raportimet (residents), Kontributet (experts) |
| 3. Data | **data workbook**, the Google Sheet you import, with `scripts/apps-script.gs` in it | the team (admin) only | Programi, Kandidatët, Skandalet… and Shërbimet, the team's own service corrections |

`npm run editorial` merges them into `data/editorial/sheets.json`. For a service, each field is taken from the last
layer that sets it: OpenStreetMap, then accepted contributions (oldest first), then the data workbook. A cell left
empty keeps what came before. OpenStreetMap is never copied into a workbook: a row exists only where something differs.

**Written by the team**, in the data workbook (one tab per kind of content, one row per item, a `qyteti` column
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
- **Premtimet**: what a candidate or mayor promised (`kandidati`: their id; `dhënë`: when and where, e.g. Fushata 2023)
  and what became of it (`rezultati`: `mbajtur`, `pjesërisht`, `pa mbajtur`, `në proces`), shown on Kandidatët, only
  with a source URL.
- **Problemet**: the documented problems of each city, shown on Situata, optionally tied to `njësitë` (unit slugs,
  comma-separated) and a `shtylla`. Many come from experts through `/<city>/raporto/#kontribuo-me-detaje`.
- **Shërbimet**: the team's corrections to the services OpenStreetMap has, one row per service that differs (`osm`: the id,
  or the "Shiko në OSM" link of the service's pin on /harta/). It overrides OSM and rates quality, and also overrides an accepted
  contribution about the same service. `gjendja`: blank or `funksionon`; `nuk funksionon` (closed or unusable: not counted as access,
  shown hollow on the map); `nuk ekziston` (wrong in OSM: left out). `cilësia`: `e mirë` (100), `mesatare` (60),
  `e dobët` (30), with a `shënimi` and the date `kontrolluar`. `shtylla`, `emri` and `koordinatat` (lat, lon) override
  OSM when filled in. A row with an empty `osm` adds a service missing from OSM (needs `shtylla` and `koordinatat`).
  Only what differs from OSM goes into `sheets.json`. Writing `funksionon` undoes a contribution that said
  `nuk funksionon`. Vocabulary in `src/data/quality.ts`.
- **Vlerësimet**: the expert panel's scores of the recommendations in `src/data/catalogue.ts`, one row per expert,
  recommendation and city: `nevoja` and `realizueshmëria` (1–5), `verifikimi` (`e konfirmuar` / `nuk konfirmohet`,
  only for a gap measured on the map, after a field check), a required `shënimi` (shown on the site), date and source.
  `vlerësuesi` is a code or role, never a name: the data tabs are served publicly. Only `final` rows count, and a score
  only once `weights.expert.minRaters` (2) experts have given one; the median becomes the expert part of the priority on
  `/<city>/programi/`, with the spread and any disagreement shown. Scoring in `src/data/recommendations.ts`, rules on
  /metodologjia/#ekspertet-pike. The tab is optional while the live sheet lacks it: the update warns and reads it as
  empty. Run `setup` in the Apps Script to add it.
- **Pikat vendore**: the points of the programme only one city has (Durrës: the floods, the port), next to the standard
  points of the catalogue that apply to all 61. One row per point: `id`, title, what we do, `situata` (today, with
  figures and who says so), target, units, competence, cost band, months, `kornizat` (EU frameworks) and `flamingo`
  (principles, `flamingoPrinciples` in `src/data/catalogue.ts`, drawn from the demands on /flamingot/), up to four
  sources. Published only with a source URL, at least one framework and one principle. Shown on the city's Programi page
  (*Vetëm në …*) and voted on at /rekomandimet/; not ranked against other cities. Points can also be written in
  `src/editorial/cities/<slug>.ts` (`local`), as Durrës's are; `--template` copies them into the tab, and once the tab
  has rows for a city they replace the file. Optional like Vlerësimet: run `setup` in the Apps Script to add it.

**Every candidate inherits the record of their party** in their own bashki: the mandates it held there and the
documented cases about its other mayors and candidates, plus a count of its cases elsewhere. A case counts against the
party of the people it is about, or against the `partia` written on the scandal; coalitions in parentheses are ignored
and LSI counts as Partia e Lirisë. Kandidatët shows it under each candidate, apart from their own cases, and says that
it is not an accusation against them.

**Service corrections and quality.** The map applies the merged service edits (accepted contributions and the
Shërbimet tab) at every build. The access figures use them the
next time `npm run data` runs, because that needs the buildings: services that do not exist or do not work are left
out, and added ones count. Besides presence, each unit and city gets a `quality` per pillar. It is the 0–100 score of
the best rated service within walking distance of each home, averaged over the homes that reach a rated one (null if
none). `rated` is the share of homes that reach a rated service. Unrated services count for presence but not for
quality. Unit pages and the city's problem cards show quality where something is rated.

Scandals and events of every city make up the timeline on the landing page. The full-screen map is at `/harta/`.

`npm run editorial` (`scripts/editorial.ts`) reads every tab of the data workbook and the reviewed rows of the reports
workbook from `PUBLIC_REPORT_ENDPOINT`, and writes `data/editorial/sheets.json`, which is committed and is all the site reads. A row that
cannot be read (unknown city or unit, a value outside the list, a scandal without a URL, an accepted contribution
missing a column its tab needs) is skipped with a warning naming its tab and row, and the rest is kept. A missing tab or column stops the script without
changing anything. Columns marked (info) and rows whose `qyteti` starts with `#` are ignored. Links must be written out
as text (`https://…`): a hyperlink behind a word is read as the word.

The workflow `.github/workflows/update-editorial.yml` runs it every 6 hours (or by hand from the Actions tab) and
commits `sheets.json` when it changed; skipped rows show as warnings on the run.

### Setting up, once

Everything runs on one Google Sheet and one Apps Script, with one setting.

1. **The sheet.** `node scripts/editorial.ts --template` writes `.cache/plani-flamingo.xlsx`, the data workbook,
   pre-filled for all 61 cities (the mayor in office in each, from `scripts/editorial-seed.ts`, with sources). In Google
   Sheets: File → Import → Upload it → "Replace spreadsheet". There is no need to share it.
2. **The script.** In the sheet: Extensions → Apps Script. Replace the code with `scripts/apps-script.gs`, save, choose
   `setup` in the toolbar and Run (allow access when asked). It creates the private reports workbook, "Plani Flamingo ·
   Raportimet", in your Drive, and logs its link.
3. **The URL.** Deploy → New deployment → type Web app, "Execute as: Me", "Who has access: Anyone" → Deploy. Copy the
   `/exec` URL and set it as `PUBLIC_REPORT_ENDPOINT` in two places: in `.env` (or wherever the site is built), and in
   GitHub, Settings → Secrets and variables → Actions → Variables, for the workflow.

When `scripts/apps-script.gs` changes, paste it again and choose Deploy → Manage deployments → edit → Version: New
version, so the URL stays the same. If the reports columns changed, or a data tab was added after the sheet was
imported (Vlerësimet), run `setup` again: it adds the missing tabs and columns and changes nothing else. (`--template` keeps the columns in the script in step with `scripts/editorial.ts`.)

Offline: `node scripts/editorial.ts --xlsx <data.xlsx> --reports <raportimet.xlsx>` reads local workbooks instead.
`--template` also writes an empty `.cache/raportimet.xlsx` for this.

The rest is still written per city in `src/editorial/cities/<slug>.ts` (copy `tirane.ts`; types and rules in
`src/editorial/types.ts`): `summary`, `comparison` (positions per topic, keyed by candidate id), `elections` (past KQZ
results) and `pledges` (past promises with an outcome), both **published only with a source URL**, and `problems`.
Every field is optional, and the page shows "në përgatitje" for anything missing.

Use `status: 'draft'` (shown as a "Draft" tag) until the text is agreed.

## Reports and expert contributions

The site is static, so the forms POST JSON to `PUBLIC_REPORT_ENDPOINT`: the web app of `scripts/apps-script.gs`, which
adds one row per submission to the private reports workbook, with an `id`, the time it arrived (`marrë`) and the status
"në shqyrtim". (Any other service that accepts JSON will do if it fills a workbook with the same tabs; to an Apps Script
URL the forms send `text/plain`, to avoid a CORS preflight.) `type` tells the tabs apart. The script's GET serves only
reviewed rows and drops every column marked `(privat)`: names, emails, contacts and the team's notes never leave the
workbook.

Without the variable, the form says it is not connected yet and cannot be submitted.

### Residents: Raportimet, published on /harta/

`/<city>/raporto/`, `type: "banor"`. The quick form sends `simple: true` with empty `categories` and no contact. A
resident's report changes no figure: once read, it is published on /harta/.

```json
{ "type": "banor", "city": "durres", "categories": ["sherbim", "rruget"], "unit": "sukth", "place": "…",
  "location": { "lat": 41.3, "lon": 19.5 }, "text": "…", "link": null, "name": null, "contact": null, "followUp": false,
  "createdAt": "2026-12-13T18:00:00Z" }
```

The team reads each row, edits `përshkrimi` to remove personal details, picks `kategoritë` for quick reports, and sets
`statusi`:

| statusi | On the site |
| --- | --- |
| empty, `në shqyrtim` | not published (being reviewed) |
| `i hapur` | published: verified, waiting for a fix |
| `në proces` | published: the team or the municipality is acting on it |
| `i zgjidhur` | published: fixed |
| `nuk publikohet` | never published: spam, personal attacks, unverifiable |

Columns: `id, marrë, qyteti, statusi, data, forma, kategoritë` (the form's category values, comma-separated), `njësia,
vendi, koordinatat, përshkrimi` (the text as published), `lidhja, përgjigjja` (what was done, shown under the report),
`përditësuar`, then `emri, kontakti, ndjekje (privat)`. Categories and statuses are defined once in
`src/data/reports.ts`. A report is published with the `id` the form gave it (`/harta/#r-<id>`). A row typed in by hand
without one gets an id from its city, date and text.

### Experts: Kontributet, applied to the data

`/<city>/raporto/#kontribuo…`, `type: "ekspert"`. The short form sends `kind: "shkurt"` with
`contribution: { tab: null, përmbledhja, burimi }` and `field: null`. The detailed one sends, in `contribution`, the
tab of the data workbook it belongs to and that tab's columns:

```json
{ "type": "ekspert", "city": "tirane", "kind": "sherbim",
  "contribution": { "tab": "Shërbimet", "osm": "node/123", "shtylla": "kopshte", "emri": "Kopshti nr. 12",
                    "koordinatat": "41.32750, 19.81870", "gjendja": "nuk funksionon", "cilësia": "e dobët",
                    "shënimi": "…", "kontrolluar": "2026-12-14", "metoda": "vizite", "burimi": null },
  "contributor": { "name": "…", "email": "…", "role": "…", "field": "arsim" }, "createdAt": "…" }
```

- `kind: "sherbim"`: a service picked on the form's map, or a place where one is missing (`osm: null`).
  `metoda` is `vizite`, `dokument`, `media` or `profesionale`; `burimi` is required for the middle two.
- `kind: "info"`: `{ tab, lloji, titulli, data, përmbledhja, burimi, njësia }`, with `tab` one of Skandalet, Ngjarjet,
  Mandatet, Premtimet, Problemet, or `null` for a correction. `burimi` is required. A promise also carries the
  Premtimet columns: `kandidati` (an id from Kandidatët, picked on the form, or `null` with `kandidati_emri` for
  someone not listed yet), `dhënë` and `rezultati` (`mbajtur`, `pjesërisht`, `pa mbajtur`, `në proces`).

In the workbook the row records what was sent (`forma`: `shkurt`, `sherbim` or the info kind) and where it goes
(`fleta`). The team checks it, fills in what its tab needs, and sets `shqyrtimi`:

| shqyrtimi | Effect |
| --- | --- |
| empty, `në shqyrtim` | nothing yet |
| `pranuar` | applied by `npm run editorial` as a row of `fleta`, with `statusi` final |
| `aplikuar me dorë` | the team copied it into the data workbook itself; the script leaves it |
| `refuzuar` | not applied |

- **Shërbimet**: the check overrides OpenStreetMap for that service: the map follows at the next build, the access
  and quality figures at the next `npm run data`. If the Shërbimet tab of the data workbook also has the service, its
  filled cells win.
- **Skandalet, Ngjarjet, Premtimet, Problemet**: a row of that tab, checked by that tab's rules. Before accepting,
  fill `faza` (Skandalet), `lloji` (Ngjarjet), `kandidati` (Premtimet, after adding the person to Kandidatët) and a
  source URL in `burimi`. For Problemet, `përmbledhja` becomes `përshkrimi` and `njësia` becomes `njësitë`.
- **Short contributions, corrections and mandates** have no tab, or need more than the form asks. Set `fleta` and
  fill the columns, or apply it by hand and mark it `aplikuar me dorë`. An accepted row without `fleta` is skipped
  with a warning.

Nothing is applied without review, and the `(privat)` columns (`kontribuuesi, email, roli, fusha, shënimi i ekipit`)
never reach the site.

## Data

`npm run data` writes:

- `data/generated/national.json`: all cities and the country (build time)
- `data/generated/cities/<slug>.json`: the units of one city (build time)
- `public/data/albania.json`: municipality outlines for the national map (runtime)
- `public/data/cities/<slug>.json`: one city's unit outlines, services and 250 m gap grid, fetched by its map (runtime)

Units are the `admin_level=8` njësi administrative. Where admin_level 9 units cover a unit, they replace it (Tirana's
Njësia 1–11, Kamëz). A unit counts as urban when it belongs to such a split, has the municipality's name, or contains a
`place=town|city`.

## Running

Requires Node 22.18+ and, for refreshing data, GDAL (`ogr2ogr`).

```sh
npm ci             # reproducible install from package-lock.json
npm run dev        # http://localhost:4321
npm run build      # static site in dist/ (~630 pages)
npm run editorial  # merge the data and reports workbooks into data/editorial/sheets.json
npm run data       # rebuild the data from OpenStreetMap, ~1.5 min for the whole country
```

`npm run data` downloads the Geofabrik Albania extract to `.cache/` on first run (or set `FLAMINGO_PBF=/path/to.osm.pbf`,
for example to reuse the Locals cache). The generated JSON is committed, so builds need no network.

The site's address and the repository it links to are not written in the code, so a fork publishes under its own name.
By default the repository is the one GitHub Actions builds (`GITHUB_REPOSITORY`) or, locally, the `origin` remote; the
site is its owner's GitHub Pages address (`https://<owner>.github.io`) and is served from `/flamingo-plan/`. Override
with `REPO_URL`, `SITE_URL` (with no path) and `BASE_PATH` (for example `/` on a custom domain); in GitHub Actions set
the last two as repository variables.

### Publishing

`.github/workflows/deploy.yml` builds the site and publishes it on GitHub Pages on every push to `main` and after each
editorial update. Once, in the repository: Settings → Pages → Source: **GitHub Actions**, and set the repository variable
`PUBLIC_REPORT_ENDPOINT` (the Apps Script web app URL) so the report forms work.

The production site at [flamingorevolution.eu/flamingo-plan](https://www.flamingorevolution.eu/flamingo-plan/) uses the `flamingo-plan` Worker in the Flamingo Revolution Cloudflare account. In that Worker's Builds settings, connect this repository with `main` as the production branch and enable Preview Builds. Use these settings:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Production deploy command | `npx --yes wrangler@4.175.0 deploy` |
| Preview command | `npx --yes wrangler@4.175.0 preview` |
| Production and Preview build variables | `NODE_VERSION=24`, `SITE_URL=https://www.flamingorevolution.eu`, `BASE_PATH=/flamingo-plan` |

Set `PUBLIC_REPORT_ENDPOINT` as a production build variable to enable report forms. For previews, supply a test Apps Script endpoint if you need to test submissions. Cloudflare posts a `workers.dev` preview URL on the pull request after the first successful branch build. The URL is public and subsequent pushes update it.

## Licence

Data © OpenStreetMap contributors, ODbL 1.0: every page credits it.
