# AKPT — Planet e Përgjithshme Vendore (PPV)

`ppv.csv` links each of the 61 municipalities to its general local plan as published by the
Agjencia Kombëtare e Planifikimit të Territorit (AKPT).

- **Source listing:** https://planifikimi.gov.al/index.php?id=732 ("Plane të Përgjithshme Vendore")
- **Retrieved:** 2026-12-15
- **Licence:** public government documents; no licence stated on the site.

## Columns

| column | meaning |
| --- | --- |
| `slug` | city slug used in `public/data/cities/` |
| `status` | `miratuar` (approved by KKT) or `ne_hartim` (page says "Në proces hartimi") |
| `akpt_page` | the municipality's AKPT page: decision, regulation, development plan, strategy, VSM, maps |
| `ppv_decision`, `ppv_date`, `ppv_decision_pdf` | the original approval ("PPV Fillestare") |
| `changes` | number of later changes, revisions or corrections listed on the page |
| `latest_*` | the most recent change, empty when there is none |

## Notes

- Link text was copied as published. A few section headings disagree with their decision's date
  (Dimal and Malësi e Madhe say 14.02.2022 but link a 14.12.2022 decision); `latest_date` is taken from the decision.
- Kavajë lists two changes both titled "Ndryshimi I"; Sarandë's correction heading has no date.
- Dibër and Malësi e Madhe have 2026 revisions approved by "KKTU", not KKT.
- File links use TYPO3 `dumpFile` tokens. They worked on the retrieval date, but `akpt_page` is the stable link.
