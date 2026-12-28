# AMVV — Sistemi i Matjes së Performancës të Bashkive 2024 (SMP 2024)

`smp-2024.csv` holds the 47 indicators that the Agjencia për Mbështetjen e Vetëqeverisjes Vendore (AMVV) reports for
each of the **61 old bashki** for 2024: finances, kindergartens, irrigation, forests, fire service, waste, social
services, staff, gender balance, EU projects and transparency. `klasifikimi-2024.csv` is the report's Annex B.

- **Source:** https://qeverisjavendore.gov.al/wp-content/uploads/2025/11/SMP-2024.pdf (November 2025, 172 pp.),
  annexes B–E, p. 71–170. Method: `Manuali-SMP-2024.pdf` on the same site.
- **Retrieved:** 2026-12-22
- **Data behind it:** finance indicators come from the Ministry of Finance, computed by AMVV; transparency from the
  Commissioner for the Right to Information (IDP); the rest is reported by the bashki themselves (AMVV notes in its
  meeting minutes that these are self-reports and some were filled in inconsistently).
- **Licence:** public government document; no licence stated.

## How the numbers were read (`smp.py`)

```
pip install pymupdf
python3 data/sources/amvv/smp.py   # downloads the PDF once into .cache/amvv/, writes both CSVs
```

The report gives the indicators only as bar charts, with no numbers on the bars. The charts are vector drawings, so
`smp.py` reads each bar's height from the PDF and converts it with the chart's own axis (scale from the tick labels,
zero from the baseline the bars stand on). Two checks, and the script stops if either fails:

1. Every indicator is drawn twice (alphabetical, then grouped by size). Both copies are read; they agree to within
   0.1 points on % indicators, 35 lekë on per-resident lekë, 10 lekë per tonne, 0.03 staff per 1,000 residents.
   The value kept is their mean.
2. The red average line, read the same way, matches the average printed beside it (e.g. 64.80 % vs 64.80 %,
   8,609 vs 8,610 lekë/ton, 17.13 vs 17.12 staff per 1,000).

Counts come out within 0.003 of whole numbers (inter-municipal agreements). Values are rounded to: lekë → 10,
kg → 1, % → 0.1, ratios per 1,000/1,500/10,000 → 0.1 or 0.01.

## Columns

`smp-2024.csv`, one row per bashki × indicator:

| column | meaning |
| --- | --- |
| `slug` | city slug used in `public/data/cities/` |
| `fusha` | area: financat, arsimi, bujqesia, pyjet, zjarri, mbetjet, sociale, stafi, barazia, integrimi, transparenca |
| `tregues` | indicator id |
| `emri` | the chart's title in the report |
| `njesia` | unit |
| `vlera` | value for 2024 |
| `pa_shirit` | `po` when the chart has no bar for this bashki: either 0 or not reported, the chart does not say which; `vlera` is then empty |
| `faqe` | the two report pages it was read from |

`klasifikimi-2024.csv` (Annex B): `madhesia` (population class), `densiteti_i_bizneseve` (business density),
`lloji_i_tokes` (agricultural, mixed, forest), `menaxhimi_i_mbetjeve` (waste service contracted out or run by the
bashki), `kryetari_2023` (whether the mayor changed in 2023; only Himarë has a new one).

## A role for each indicator (`perdorimi.csv`)

Written for the programmes by political direction, removed on 28 December 2026; no code reads it now. The needs of the programmes are in
`scripts/local_elections/countries/albania/needs.csv`.

One row for each of the 47, written by hand; no expert has checked it. `roli`: `nevoje` (a gap that a measure answers), `berthame` (measured under a point every programme has), `kapacitet` (what the
municipality can afford, shown on the memo) or `kontekst` (not used). An indicator counts as a need only when its better side is
clear (`kahu`), the municipality can act on it, and it does not repeat another. `pse` gives the reason. The link from an indicator
to a measure, with its target, is in `data/politikat.csv`.

## Notes

- **The averages are weighted**, not the mean of the 61 bars: AMVV's "Mesatarja" is the national figure (e.g. own
  revenue 18,497 lekë per resident, while the simple mean of the bashki is about 9,600).
- **Staff per 1,000 residents** (`punonjes_per_1000_banore`) runs from 9.5 (Shkodër) to 57 (Fushë-Arrëz), average
  17.1. This is much higher than the Ministry of Finance's 2023 local-finance analysis (Fushë-Arrëz 28, Tiranë 13):
  SMP uses the bashki's own staff counts and its own population base. Use one source per comparison.
- Transparency scores (`publikimi_*`) are 0, 50 or 100: not published, partly, fully (from IDP's 2024 monitoring).
- Missing bars cluster where a service is absent (private kindergartens: 39 bashki; forest plans: 35;
  inter-municipal agreements: 33), so `pa_shirit` mostly means 0 there.
- Mapping to the 2027 map (46 bashki) is not done here; sums or weighted means over the merged parts need the
  population weights, as elsewhere on the site.
