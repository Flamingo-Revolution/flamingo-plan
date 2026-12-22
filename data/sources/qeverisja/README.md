# Governance by bashki

`governance-municipal.csv` is written by `build.py` (`python3 data/sources/qeverisja/build.py`) from two sources
already in this repository, one row per bashki:

| Column | From | Meaning |
| --- | --- | --- |
| `ppv_approved`, `ppv_year`, `ppv_changes` | [`../akpt/ppv.csv`](../akpt/README.md) | the general local plan: approved (1) or being drafted (0), year approved, later changes |
| `budget_2026_final` | [`../buxheti/buxheti.csv`](../buxheti/README.md) | 1 if a final 2026 budget or PBA 2026–2028 was found on the bashki's site, 0 if only a draft; empty when no document was found, which means unknown, not unpublished |

The data layers add two more governance figures from the political record (`data/editorial/sheets.json`), counted
the way the swing index counts them: documented cases with a source URL, and disruptions (resignation, dismissal,
court) since May 2023. All cases are still `draft` in the editorial sheet.
