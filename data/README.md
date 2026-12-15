# Project data

Data files live here, separate from the TypeScript code that reads and transforms them.

- `generated/` contains the computed national and municipality summaries from `npm run data`.
- `editorial/` contains the committed merge of the two reviewed workbooks.
- `elections/` contains the hand-edited election history CSVs and their editing guide.
- `examples/` contains generated sample service records used in the editorial workbook seed.
- `sources/` contains external source data and provenance, including INSTAT extracts and ASIG download notes.

`public/data/` is the published copy fetched by the browser maps; `npm run data` refreshes those files alongside
`generated/`. Keep source datasets and their metadata together under this directory when adding more providers, such as
ASIG. Record each source's download URL, retrieval date, licence, and any transformations in its subdirectory.
