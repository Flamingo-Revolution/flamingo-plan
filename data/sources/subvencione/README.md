# Subvencione: subsidies a bashki can give, and how much each city needs them

Research of 29 December 2026. No page and no programme reads it: `adapt.py` remains the only thing that chooses policies.

- `shembujt.csv`: real schemes, by hand, with a link. `kontrolli` says how each was read (document, news, or in part).
- `llojet.csv`: ten kinds of subsidy, by hand: the policy of ours it is closest to (empty = none), the figures that show the need, who is counted and the unit cost.
  In `treguesit`, `nevoja:<id>` is a need of `needs.csv`; `<indicator>:<from>:<full>` is a figure with its own limits.
- `nevoja.csv`: one row per bashki and kind. Written by `python3 data/sources/subvencione/build.py`; do not edit it by hand.

## Columns of nevoja.csv

- `nevoja`: 0 to 1, the mean of the figures. `niveli`: high from 0.6, medium from 0.3. `tregues`: how many of the figures exist there.
- `sa`: how many people, families, posts or grants. `kosto_mije_leke`: that times the unit cost, per year (`ngrohje`: once).
- `ndaj_te_ardhurave_te_veta`: the cost as % of the bashki's own revenue (SMP 2024).
- `me_pare`: what must come before the subsidy, such as a bus line or kindergarten places.

## Limits

- The limits, levels, the choice of figures and the assumptions in `si_llogaritet` are Claude's; no expert has checked them.
- Costs only give an order of magnitude. Euros count as 100 lekë, a round number, not the rate of the day.
- `qira`: no figure says how many families rent. `sa` only repeats Berat's coverage elsewhere, so it is a comparison, not the number in need.
- `cerdhe` counts children already in kindergarten and assumes that families on economic aid have as many as others.
- `uji`, `tarifa`, `ngrohje` and `cerdhe` all lean on economic aid, so their rankings look alike. Part of that figure is by county.
- `fermere`: farm jobs are a county figure; counts all rural residents, not farmers.
- `autobus`: OpenStreetMap misses stops, so check `me_pare` locally.
- `mjeke`: vacancies in hospitals only; Koprivnica pays family doctors. Whether a bashki may top up a state doctor's pay is not checked.
- State aid rules for farmers and businesses, and the state's own farm support, are not checked.
