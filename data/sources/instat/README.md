# INSTAT source tables

These CSVs are small, attributed extracts of official INSTAT statistical tables. They provide context and comparison
totals; they do not contain facility locations and must not be used as substitute service pins in the access index.

- `education-municipal-2023-2024.csv` is Tab 6.1, municipality rows only, from the [Regional Statistical Yearbook 2024](https://www.instat.gov.al/en/publications/books/2025/regional-statistical-yearbook-2024/), school year 2023–2024. The table reports enrolment and class/teacher indicators, not numbers or coordinates of schools. Prefecture-total rows are omitted where the published table repeats a name for the prefecture and its municipality.
- `health-primary-care-prefectures-2023.csv` is Tab 7.2 of the same yearbook. Health-centre and workforce totals are by prefecture, not municipality.
- `health-hospitals-prefectures-2023.csv` is Tab 7.3 of the same yearbook. Hospital and bed counts are by prefecture, not municipality.
- `health-national-2025.csv` is transcribed from INSTAT's [Healthcare and accident at work indicators 2025](https://www.instat.gov.al/media/yhejjwvh/healthcare-and-accident-at-work-indicators-2025.pdf), published 29 October 2026.

- `census-2023-municipal.csv` is extracted by `census_2023.py` from the 12 qark publications of the [Census of Population and Housing 2023](https://www.instat.gov.al/media/14303/cens-2023.pdf) (INSTAT, 31 October 2024): Tab. 2.2 (age groups), 2.10 (educational attainment 15+), 2.18 (household amenities), 2.20 (dwellings by occupancy and type of building; vacant includes second homes), 2.21 (inhabited dwellings by water supply and toilet), one row per bashki, as counts. The script checks each table against its own totals, the population against `src/data/bashkite/population.ts`, and the column order against the households. Lezhë's flush-toilet figure is printed with a digit missing ("14 48") and is rebuilt from its table's total as 14 480.
- `lfs-2025-prefectures.csv` is extracted by the same script from [Tregu i punës 2025](https://www.instat.gov.al/media/z2spcnzy/tregu-i-punes-2025____.pdf), Tab. 3.3–3.8: employment, unemployment and participation rates (15+), and employment by sector, by qark. The labour force survey has no figures by bashki; the data layers use the qark's as a proxy.

Rebuild with `python3 data/sources/instat/census_2023.py <download folder>` (needs `pdftotext`, poppler-utils).

Retrieval checked 14 December 2026 (census and labour force: 22 December 2026). INSTAT marks the Regional Statistical Yearbook 2024 © INSTAT and says reproduction requires prior written permission; these compact extracts are retained as project working data with attribution. Confirm reuse rights before redistributing them beyond this project. The 2025 indicators are public figures from the cited INSTAT publication.
