# Mountain Package zones

`bashkite.csv`: one row per bashki with zones declared by the government under law 20/2025, at the bashki's own request (art. 4).

- `vendimi`, `data`, `url`: the first decision. The 50 up to 30 June 2026 are from the register of acts on Magjistrat.al. Fushë-Arrëz and
  Prrenjas (RTSH) and Korçë (ATSH) are from the news: no decision number, and `data` is the day it was reported.
- `shtuar`, `shtuar_url`: the last time zones were added, where the news reported it. Other additions may be missing.

Checked 2026-12-28. The minister's own totals agree: 25 bashki on 19 March 2026, 32 on 1 April, 40 on 24 April, 50 on 6 July, 52 by late August.
No decision was found for Divjakë, Finiq, Has, Libohovë, Peqin, Pustec, Roskovec and Tiranë. The register stops at 30 June, so look for these
again before saying they have none.

`zonat.csv`: the area of each zone, in hectares. `burimi` is `vendim` (read from the decision, where digits and words agree for every
zone) or `lajm` (from the news, several zones in one row; `rreth` = `po` where it only says "over"). The number of zones read equals the
minister's totals: 205 on 19 March 2026, 272 on 1 April, 304 on 10 April, 350 on 24 April. On 6 May he said 369 and the decisions give 365.

- Korçë: RTSH says over 1,500 ha, used here. ATSH says 1,073, but the zones it lists add up to more.
- Delvinë: the decision's 21,476 ha is more than our outline of the bashki, so its share is shown as 100%.

`build.py` writes `paketa-e-maleve.geojson` here and in public/data/. The outlines of the zones are maps inside the decisions, so the
layer shows the whole bashki, coloured by hectares (src/maleve.ts).
