# Project data

Data files live here, separate from the TypeScript code that reads and transforms them.

- `generated/` contains the computed national and municipality summaries from `npm run data`.
- `editorial/` contains `sheets.json`, what the team writes per city, edited by hand (README, "What is computed and what is written").
- `elections/` contains the hand-edited election history CSVs and their editing guide.
- `sources/` contains external source data and provenance, including INSTAT extracts and ASIG download notes.

`public/data/` is the published copy fetched by the browser maps; `npm run data` refreshes those files alongside
`generated/`. Keep source datasets and their metadata together under this directory when adding more providers, such as
ASIG. Record each source's download URL, retrieval date, licence, and any transformations in its subdirectory.

## The data catalogue

`/te-dhenat/katalogu/` lists every CSV and GeoJSON here, like a CKAN portal: source, licence, columns, which bashki
each covers, and an explorer (table, map, filtered download). The datasets are described in
`scripts/local_elections/countries/albania/datasets.toml`; `npm run analysis` measures them into
`generated/analysis/datasets.json` and writes the downloads to `public/data/katalogu/` (not committed; run
`npm run analysis` before `npm run dev`). The per-bashki map files in `public/data/cities/` are offered there as
standard GeoJSON (services, units, cells without services). Every CSV and GeoJSON under `data/` is listed and explorable:
one without a `[[datasets]]` entry gets a plain one (file name as title, level guessed from its columns, marked
"Pa përshkrim ende"), and `npm run analysis` warns about it. Write the entry to give it a description and licence.
The rule files in `scripts/local_elections/countries/albania/` (needs, rules, evidence …) are listed too, but only through
an entry. JSON files are offered as tables or maps: an entry with `table` names the function of `scripts/local_elections/jsontables.py`
that makes one. A JSON file without an entry is not listed. An entry can publish a part of a CSV (`leave_out`, `within`, `hide`): the dossier's files are offered without the
unverified slogans, the editors' notes and the people, which the site does not show either.
