# Social protection by qark (2024)

`social-protection-prefectures.csv` is written by `build.py` (`python3 data/sources/mbrojtja-sociale/build.py`). It is
a transcription of three tables that no agency publishes by bashki, only by qark:

| Column | Source | What it counts |
| --- | --- | --- |
| `economic_aid_families` | [SHSSH, Raporti vjetor 2024](https://www.sherbimisocial.gov.al/wp-content/uploads/2025/05/RAPORT-VJETOR-SHSSH-2024.pdf), Grafik nr.2 | average families in the economic aid scheme (ndihma ekonomike), 2024 |
| `disability_payment_persons` | [SHSSH, Raporti vjetor 2025](https://www.sherbimisocial.gov.al/wp-content/uploads/2026/03/RAPORT-VJETOR-2025-WEB-i-ripunuar-17.02.20261.pdf), Grafik nr.6 | average persons with disabilities paid (PAK), 2024 |
| `pensions_old_age`, `pensions_invalidity`, `pensions_family` | [ISSH, Statistika janar–dhjetor 2024](https://www.issh.gov.al/wp-content/uploads/2025/06/Permbledhje_statistika_2024_25.06.2025-1.pdf) | pensions at the end of 2024 by regional directorate (DR Peshkopi = qark Dibër), urban plus rural |
| `population_2023`, `households_2023` | summed from `../instat/census-2023-municipal.csv` | denominators for shares |

The figures are chart labels and table rows. `build.py` checks every column against the national total the report
prints (46 878 families, 73 559 PAK, and the ISSH TOTAL rows). Elbasan's economic aid is printed truncated
("11,19"), so it is rebuilt as the national average minus the other qarqe: 11 197. The 2025 economic aid figures by
qark are truncated in the 2025 report for most qarqe and are not used. Pensions are counted where they are paid
from, and the ISSH totals leave out pensions in transfer between directorates.

The data layers use these as **qark proxies** for every bashki (`proxy = region:<qark>` in `facts.csv`). Some bashki
publish their own economic aid figures (e.g. Lezhë's social protection sheet, Belsh's open data, the four-year
"Plani Social" of each bashki), but not in a common form; they could replace the proxy bashki by bashki.

Retrieved 22 December 2026.
