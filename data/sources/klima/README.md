# Klima: heat and cold in each bashki

`klima.csv`, written by `klima.py` (needs GDAL and shapely; a minute the first time). One row per old bashki (61).

- `max_muaji_i_nxehte`, `min_muaji_i_ftohte`: the mean daily highest temperature of the warmest month and the mean daily lowest of the coldest, °C, in the main town.
- `min_fshati_i_larte`: the second one in `fshati_i_larte`, the place that lies higher than nine in ten of the others of the bashki. It stands for snow and ice on
  village roads, which nobody publishes by village. The snow maps of CHELSA were tried and left out: they give no snow to Pukë and to villages of Pogradec.
- Source: [CHELSA V2.1](https://chelsa-climate.org/), means of 1981–2010 at about 1 km (Karger et al. 2017, https://doi.org/10.1038/sdata.2017.122).
  A model: good for comparing places, too cool for the summers of today, and doubtful on the coast (Durrës looks cooler than it feels).
- Places: OpenStreetMap; the twelve cities missing from the extract have a centre set by hand in the script. Heights: Terrain Tiles on AWS.

`rules.py` makes `climate.summer_max`, `climate.winter_min` (parts of a merged bashki weighted by people) and `climate.high_village_min` (its coldest part) of them.
Where a need starts (needs.csv: 29–32 °C, 2 to −4 °C, −2 to −6 °C) is Claude's choice from the spread of the 61 values, checked by no expert.
