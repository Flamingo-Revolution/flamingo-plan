# local-elections

A reusable standard for local-election campaigns, taken from Plani Flamingo (Albania, local elections 2027). It
defines the data structure of a campaign, measures what each municipality lacks, scores a programme for it, says
where to go first, and fills the campaign materials. Any country can use it by writing its own spec.

It is a Python package with no dependencies (Python 3.11+), and it is what the Plani Flamingo site runs: the site
computes nothing itself. `npm run data` and `npm run analysis` call it, and the site renders the JSON it writes.

```
OpenStreetMap extract ──local-elections data──▶ data/generated/ + public/data/   (access per municipality and unit)
spec (TOML) + data + sheets ──local-elections site──▶ data/generated/{layers,rules,adapt,analysis}/
                                                        └──▶ the site (Astro) only reads these
```

From the repository root, nothing to install:

```sh
npm run data        # = PYTHONPATH=scripts python3 -m local_elections data . && npm run analysis
npm run analysis    # = PYTHONPATH=scripts python3 -m local_elections site .
```

As a command, for other countries or the notebook (`pyproject.toml` is at the repository root):

```sh
pip install -e .                # or: pip install -e ".[notebook]"
local-elections countries
```

## Three parts

| Part | What it is | Who writes it | Format |
| --- | --- | --- | --- |
| **Spec** | The rules of one country: levels of government, measured services, political sides, programme catalogue, campaign plan, materials | the team, by hand, once | 4 TOML files in a folder, plus `layers.toml` for the data layers |
| **Dataset** | The facts of one election: municipalities, units, measured access, the political record | an importer, or `local-elections access` plus your own files | 4 JSON files in a folder |
| **Outputs** | Analysis, recommendations, field plan, material texts | `local-elections analyze`, and `site` for the site | JSON, CSV, Markdown |

### Spec (`scripts/local_elections/countries/<id>/`)

| File | Holds |
| --- | --- |
| `country.toml` | name, language, names of the levels (region / municipality / unit); **sides** (parties by name prefix, one catch-all); **swing** settings (election cycles, years compared, council year, major sides, events since); **reform** (merged municipalities); **osm**: how to read the OpenStreetMap extract (admin levels, name prefixes, alphabet) |
| `pillars.toml` | the services measured (*pillars*): OpenStreetMap tag rules, walking distance, whether in the access index; what counts as a home; per pillar, `extract` (its own OSM layers, e.g. street lamps and lit roads, a line reached along its length) and `in_priorities = false` (measured and shown, but not among what a place lacks most) |
| `programme.toml` | scoring **weights**; competences; cost bands (shown, never scored); time fit; **groups**; **frameworks** and **principles** (the gates: every point names at least one of each); the **recommendations** catalogue, or `catalogue`, the path of a CSV that holds it (Albania: `data/politikat.csv`, rows with `pikezohet = po`) |
| `layers.toml` | the **data layers**: variable dictionary, sources, CSV tables to read, problem rules (see below) |
| `profiles.toml` | optional, read by `rules.py` and `adapt.py`: files, size classes, what each kind of city asks for, the core on clean government |
| `campaign.toml` | the **phases** of the plan, each step `ready` / `partial` / `missing`; the **materials** kit; the **text fields** materials are filled with (defaults may use `{name}`, `{lacks}`, `{proposals}`) |

Albania is the first spec (`countries/albania/`): the site's pillars and catalogue are edited there, not in `src/`.
`countries/_template/` is a generic English one to start from.

### Dataset (one folder)

| File | Holds |
| --- | --- |
| `meta.json` | `standard` version, `country` (spec id), `generated_at`, `sources` |
| `territory.json` | `municipalities` (slug, name, region, population, `metrics` such as `class_size`, `indicators`) and `units` (slug, municipality, name, `kind` urban/rural, `indicators`). Indicators per pillar: `counts`, `access` (% of residential floor area within walking distance), `quality`, `rated`, `floor_without`, and `homes`, `floor_km2` |
| `politics.json` | `mandates` (who governed since when, party), `unit_results` (old units before the present municipalities), `councils` (seats per side, total), `candidates` (role `incumbent` / `running` / `former`), `scandals` and `events` (counted only with a source URL) |
| `programme.json` | `local_points` (points only one municipality has, never ranked) and `assessments` (expert scores 1–5 per recommendation) |

Every field is in `local_elections/model.py`. Merged municipalities are not stored: they are rebuilt from the spec's
reform at every run.

### Outputs

| File | Holds |
| --- | --- |
| `national.json` | the election map ranked by access, the swing index of each municipality, plan readiness, materials |
| `municipalities/<slug>.json` | facts, access, swing with its parts, the programme (musts, second priority, the rest, local points), each unit's priorities, and the default texts of every material |
| `field-plan.csv` | where to go first: swing and access side by side, with the three units furthest from services |
| `recommendations.md`, `campaign.md` | the same, readable |

## Data layers

The dataset above is shaped for the analysis. The **layers** are the same knowledge in the simplest common shape, so
any source can be added without code: a census table, an OSM extract, a yearbook, a residents' survey.

| Layer | Kind | Where it lives |
| --- | --- | --- |
| population, social, services, infrastructure, governance | **facts**: numbers about a place | `facts.csv`, one row per number; the layer is the first part of the variable id |
| problems | a fact that crosses a line, or a problem residents or experts report | `problems.csv`, linked to a variable |
| recommendations | the catalogue: what a point does, and which variable it moves | `recommendations.csv` |

```
places.csv           id, level, name, parent, parts      country > region > municipality > unit
variables.csv        id, layer, label, unit              every variable a fact may use
sources.csv          id, label, url, date
facts.csv            place, variable, value, year, source, proxy
problems.csv         id, place, variable, title, value, origin, source
recommendations.csv  id, variable, domain, scope, title
```

Place ids are the municipality slug (`tirane`), `<municipality>/<unit>` (`tirane/kashar`), `region:<id>` and the
country id. Variable ids are `<layer>.<name>`, and `services.<pillar>.count | access | quality` for each pillar.

What goes in is set in the spec's `layers.toml`: the variable dictionary, the sources, the `[[tables]]` to read (a
wide CSV with one row per place and a `columns` map from column to variable), the figures the dataset already holds
(`[metrics]`), and the `[[problems]]` rules (`below` / `above` a value). A table can also make percentages from
counts (`shares`), sum a merged municipality from its parts (`additive = true`), and stand in for the places below
it when they have no figure of their own (`proxy = true`, for a qark's rates): such a fact names the place it comes
from in `proxy`, and never makes a problem. To add a census table, add one `[[tables]]`
block. `[links]` gives the variable of a catalogue point the scorer has no measure for (governance and economy
points), so it links to facts and problems without changing its score; `[politics]` adds documented cases and
disruptions from the dataset. Problems from residents or experts come in through `--problems`, as a CSV in the columns of `problems.csv`
with their own `origin`.

```sh
local-elections layers albania <dataset> <out> --root .   # --root: where the tables' paths start
```

It warns about table rows it cannot place, checks that every link resolves (place, variable, source, problem), and
lists the variables no source fills yet. For Albania the social layer comes from the census 2023 by bashki
(education, household goods), and by qark, as proxies, from the labour force survey 2025 (work), the State Social
Service (economic aid, disability payment) and the Social Insurance Institute (pensions).

## Commands

```sh
local-elections data [<repo>] [--spec albania] [--pbf x.osm.pbf] [--cached] [--out <folder>]
                                                         # OSM extract → data/generated/ and public/data/
local-elections site [<repo>] [--spec albania]           [--date YYYY-MM-DD]   # everything the site renders → data/generated/{layers,rules,adapt,analysis}/
local-elections check <spec> [--data <dataset>]          # validate a spec, and a dataset against it
local-elections new-country <folder>                     # copy the template spec
local-elections access <spec> <units> <services> <buildings> <dataset>
local-elections import plani-flamingo <repo> <dataset>   # this site → the standard dataset
local-elections analyze <spec> <dataset> <out>
local-elections layers <spec> <dataset> <out> [--root <repo>] [--problems <csv>]
```

`local-elections site <repo>` (`npm run analysis`) runs every step the site needs, in order: `layers.py`, `rules.py`, `adapt.py`, `site.py`.
`local-elections sensitivity <repo>` (`npm run sensitivity`) then tests how much the programmes change when the limits, settings and figures do.
`rules.py` says which policies apply where, and writes the matrices of the site; `adapt.py` starts from it and gives each municipality its own programme: its problems, one policy
for each, where to begin, a target, open grants and evidence. The method is at the top of `adapt.py`; the points of every policy, and the numbers they depend on, are in `scoring.py`, and the texts of the campaign materials in `materials.py`; `evidence.csv` ties studies
and dossier cases to policies, by hand: whether the report asks for the policy or supports it (`si`), and why; no city means the whole
country. `burimet.csv` gives each type of institution its points, when it supports a policy and when it asks for it (the site repeats them in `src/scoring.ts`; the build checks they agree). It writes
`data/generated/adapt/programmes.json`, which the page of each city shows, and tables to check in `scripts/artifacts/<country>/adapt/`.

`<spec>` is a built-in id (`albania`) or a folder.

### Albania, from this repository

```sh
npm run data                                         # or: --cached to reuse the layers already in .cache/
local-elections import plani-flamingo . /tmp/al-data # the standard dataset, for analyze, layers and the notebook
local-elections analyze albania /tmp/al-data /tmp/al-out
```

The data build reads the Geofabrik extract (`.cache/albania-latest.osm.pbf`, downloaded if missing, or
`FLAMINGO_PBF=/path/x.osm.pbf`) and the reviewed service corrections in `data/editorial/sheets.json`. The importer
reads what the site reads (`data/generated/`, `data/editorial/sheets.json`, `data/elections/*.csv`, the INSTAT CSV,
the census in `src/data/bashkite/population.ts`) and, if `node` is available, the local points written in
`src/editorial/cities/*.ts`.

### A new country: Germany, for example

Everything country-specific is in a spec folder; the code stays as it is. For a German state:

1. **Spec.** `local-elections new-country scripts/local_elections/countries/germany`. The template's `[osm]` table is
   already set for a Berlin extract; for another state change `pbf_url` (Geofabrik has one per Land) and check the
   levels on the OSM wiki (Gemeinde 8, Kreis 6, Stadtbezirk 9). In `country.toml` set the parties as **sides** (by
   the name prefixes the election results use) and the election **cycles**; in `pillars.toml` translate the labels
   (the tag rules hold across Europe; `Kita` is `amenity=kindergarten`); in `programme.toml` write the catalogue, the
   competences of a German municipality and the frameworks your points must cite; in `campaign.toml` the plan.
2. **Data build.** `local-elections data <folder> --spec scripts/local_elections/countries/germany` writes, under
   `<folder>`, the same files as for Albania: every Gemeinde and district with its access per pillar, and the map files.
   Needs GDAL (`ogr2ogr`); a Land takes minutes, all of Germany is better run Land by Land.
3. **Politics.** Without a site to import from, write the dataset: `local-elections access` gives `territory.json`
   from GeoJSON (or convert the data build's output); add `politics.json` (mayors, councils, results; cases and events
   only with a source) and, when you have them, `programme.json` (local points, expert scores). Without politics the
   analysis still runs, and the swing index says "no data".
4. **Check and run.** `local-elections check <spec> --data <dataset>`, then `analyze`, `layers` for the census
   tables, and the notebook with `SPEC` and `SOURCE = None`.
5. **A site.** Fork this repository, point `npm run data` and `npm run analysis` at the new spec (`--spec`), and
   translate the pages: they render whatever the spec and the data say.

## Notebook

[../analysis.ipynb](../analysis.ipynb) runs the whole analysis step by step: spec and dataset, access, swing, where to go
first, the programme, one municipality up close, campaign readiness. It writes every artifact to `scripts/artifacts/<country>/`:
the outputs of `analyze`, the figures (PNG), the tables (CSV) and `run.json` (spec, package and Python versions, the
repository commit and whether it had uncommitted changes, time). Set the parameters in its first cell, then run it
top to bottom. It needs the optional tools:

```sh
pip install -e ".[notebook]"
cd scripts && jupyter lab analysis.ipynb
```

## The algorithms

All weights and thresholds are in the spec, none in the code.

- **Access** (`osm.py` from an OSM extract, `access.py` from GeoJSON): for every home (a residential building without a business or public use, weighted by
  footprint × floors), whether a service of each pillar is within its walking distance, straight-line, in a local
  metric projection. An area (a park) is reached at its edge. Quality is the score of the best rated service in reach.
  The **access index** is the equal mean of the pillars marked `in_index` (bus stops are left out: proximity is not
  frequency).
- **Reform** (`territory.py`): a merged municipality is summed from its parts. Access is weighted by floor area and
  quality by the floor area that reaches a rated service. Ranks are taken on the election map.
- **Swing index** (`swing.py`): how open a race looks for an independent, 0–100, the equal mean of four parts that
  have data: side changes over the cycles, closeness of the last council, seats outside the major sides, documented
  cases plus disruptions (capped). This is an indicator, not a forecast.
- **Programme** (`programme.py`, only in the reports of `analyze`; the site shows the programmes of `adapt.py`): each recommendation gets a **priority**, from the open-data need (the absolute gap
  mixed with the municipality's percentile among all), the expert median (from 2 raters) and later a survey, and
  a **feasibility**, from competence and time to deliver. The two are never merged.
  A quadrant follows (start / prepare / verify / quick / later). The **musts** and **second** tiers are the top 3 + 3,
  ranked by need first and feasibility second, spread across domains. A gap that may be a hole in the map is used
  only as a filler.
- **Campaign** (`campaign.py`): plan readiness; each municipality's facts (index, rank, the three services it lacks
  most, three proposals: local points first, then the musts), and the material texts filled from them; the field
  plan.

## Faithfulness to the former TypeScript

The package replaced the site's own computations (scripts/build-data.ts, the scoring, swing and merger code in
`src/data/`). On the same input it gives the same files: the data build reproduces every file of `data/generated/`
and `public/data/` byte for byte, and the built site is the same page for page. One change is on purpose: cost no
longer counts in the feasibility score. Rounding is half up and sums are added left to right, as in
JavaScript (`territory.hround`, `territory.jsum`), so the last digit never differs.

`local-elections analyze` ranks every bashki among the 46 of the 2027 map; the site ranks the 33 untouched bashki
among the old 61, so its ranks can differ there.

## Licence

AGPL-3.0 with an additional non-commercial term: see [LICENSE](LICENSE).
