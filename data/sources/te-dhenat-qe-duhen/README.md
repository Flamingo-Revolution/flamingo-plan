# Data still needed

For [/te-dhenat-qe-duhen/](../../../src/pages/te-dhenat-qe-duhen.astro), read by [src/data/politikat/duhen.ts](../../../src/data/politikat/duhen.ts).

`te-dhenat.csv`: one row per figure that would let the policies be judged in each bashki, by hand.

- `tema`: a theme of the policies. `politikat`: the policies that need it. `nevojat`: needs of `needs.csv`; the policies they open are added on the page.
- `tani`: the indicators that already show part of it. The page counts the bashki they cover; empty means we have nothing.
- `si`: `botuar` (published by bashki, only to be extracted), `zone` (published only for the qark or the water company), `kerkese` (an institution
  should hold it: ask) or `terren` (someone has to count or check it).
- `kush`: who holds it, separated by `;`. `hapi`: the first step. `url`: where it is published.

Every policy marked `pa-te-dhena` in `rules.csv` and every need without a figure must have a row, or the build stops. When a figure arrives, change the
rules and remove the row or fill `tani`. Needs where fewer than five bashki lack a figure are left out, and so are local plans and parks: the bashki
without those figures are the merged ones and those the rule does not cover.

Vacant homes and homes in apartment blocks (census Tab. 2.20) were extracted on 2026-12-28 and left the list; why the homes are vacant stayed.

Checked 2026-12-28: census tables, the ERRU 2024 report and the INSTAT waste and accident releases were opened. `kush` for the `kerkese`
and `terren` rows is our judgement of who should have it; nobody has been asked yet.
