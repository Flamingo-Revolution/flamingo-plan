# Local economy by bashki (INSTAT)

`ndermarrjet.csv`: active enterprises at the end of each year 2021–2025 for the 61 bashki, by kind of producer, size,
legal form, ownership and gender of the owner or administrator, with building permits 2023–2025. `python3 data/sources/ekonomia/build.py` rebuilds it.

- **Source:** the workbooks on INSTAT, [Tregues sipas Bashkive](https://www.instat.gov.al/sq/temat/statistikat-e-pergjithshme-dhe-rajonale/tregues-sipas-bashkive/)
  (business registers 2021–2025; building permits to Q3 2026). Retrieved 27 December 2026. No licence is stated there.
- **Checks:** the 61 bashki add up to the national total in every table and year, and parts add up to each bashki's total.
- **Empty cells:** INSTAT hides small groups (e.g. foreign-owned enterprises in Pukë). Empty is not zero.
- **One correction:** the 2025 legal-form table has Klos and Mat swapped; the other tables and earlier years show which is which.
- **Farmers are not in it.** The register counts them apart, so rural economies look smaller than they are.
- **Permits:** new buildings (number and floor area, m²) and buildings plus civil works (approximate value, million lekë). The last two
  quarters of 2025 are preliminary, because not every bashki reported. One large project can make a year.
- INSTAT gives activity by bashki only as goods or services. The full split (trade, food, industry …) exists by qark, in the
  Regional Statistical Yearbook, Tab. 9.2.

`ndermarrjet-vite.csv`: the main counts again, one row per bashki and year 2021–2025.

## Kept out of the repository

The script also saves `pagat.csv` (average gross wage by bashki, edition 2025) and `pbb-qarqet.csv` (GDP per resident by
qark, edition 2023, thousand lekë) in `.cache/ekonomia/`. They come from INSTAT's GeoData Hub under CC BY-NC-ND 4.0, which does not
allow publishing a changed copy, and everything under `data/` is published in the catalogue.
