# Politikat: one document for every policy

**[data/politikat.csv](../../politikat.csv)** holds all of it: the policies Plani27 proposes and what candidates in European cities
proposed. Edit it by hand, in a spreadsheet or a text editor; a bad value stops the build with its row. Read by
`src/data/politikat/politikat.ts` (/politikat/ with its sections #partite and #harta, /qendrore-lokale/) and by
`scripts/local_elections/` (rules, programmes). After a change to a scored row, run `npm run analysis`.

`lloji` says which kind a row is:

- `plani27`: a policy of ours. Five things are always needed besides `id` and `titulli`: `pershkrimi`, `baza` (F1–F3), `tema`,
  `parimet` (a Flamingo principle) and `kornizat` (a European framework), plus `madhesia` (below). That is enough to list it on /politikat/ as a new idea.
  - Scored per bashki and part of the programmes when `pikezohet = po`; then also fill `fusha`, `vlen_per`, `niveli`, `muaj` (`kosto` is optional),
    `arsyeja`, `parimet_e_qeverisjes`, `ekspertiza`, `prova_eksperti`, `prova_banoret` (and `objektivi` or `nevoja`). This **changes
    the programmes of every city**, and `tema` may stay empty.
  - `burimi`, optional: where something similar is done already, as `emri | https://…`, several with `;`. Shown on /politikat/; not counted in any score.
  - A measure of the directions when `ndikimi` is filled in or a European proposal supports it; then also fill the columns below.
- `tjeter`: a policy proposed in Europe that is not ours. `titulli` is a statement of what would be done ("Transport publik edhe
  natën"), never a topic or a service ("Transporti publik"); opposite positions are separate rows. It needs `id`, `titulli`, `tema`,
  `kompetenca` and `madhesia`. It is only listed on /politikat/, never scored. To adopt it, add a `plani27` row and
  move its proposals from `politika_tjeter` to `mbeshtet`, then delete the `tjeter` row. Keep its `id`, so that links to it still work. Then give it a rule in
  `scripts/local_elections/countries/albania/rules.csv` and, when no need opens it, the problem it answers in `src/materials/problemet.ts`; run `npm run build`, which stops if one is missing.
- `tema`, two that are easily mixed up: `mjedisi` is nature and health outdoors (parks, trees, forests, coast, protected areas, farmland, air, noise,
  heat, animals); `infrastruktura` is what is built and serviced (water, sewers, storm drains, waste and cleaning, energy, public and historic buildings).
  Roads and parking stay in `rruget`. The needs, the indicators and `te-dhenat-qe-duhen` use the same themes.
- `evrope`: one proposal of one candidate, in English. `mbeshtet` names the policies of ours it supports (several with `;`), and
  `kompetenca` / `kompetenca_tjera` the service it is about. A proposal that supports none of ours names its `tjeter` row in
  `politika_tjeter`; with both empty it is listed under "Premtime ende pa politikë", so give new imported rows one of the two. `perdoret = jo` (10 rows: not to be cited, or satire) is never counted.
  `python3 data/sources/politikat/import.py <workbook.xlsx>` adds the new rows of a workbook and leaves the others as they are.

Extra columns are allowed: the site ignores the ones it does not know. Never reuse or rename an `id`: votes, links and `mbeshtet` use it.

In this folder: `partite.csv`, one row per party or list and country, edited by hand. `krahu`: `majtas`, `gjelber`, `qender`,
`djathtas`, two of them separated by `;` for a left-green list, or empty when it is independent, local or unclear (not counted).
Liberal parties (`familja` = Liberale) count as `qender`, and the site labels that group “Qendra dhe liberalët”; the one exception is Denmark's Venstre, `djathtas`.

## Where a policy applies

`madhesia`, on every `plani27` and `tjeter` row: one or more of `rural`, `ndermjetem`, `qytet`, `metropol`, separated by `;`. All four
means any bashki. Shown and filtered on /politikat/ (?madhesia=). Claude's judgement from the titles, unchecked, moved on 2026-12-27 from the old population
bands (`vogel`, `mesme`, `metropol`). It must agree with `popullsia_min`: 50000 there means no `rural` here. The programmes use both: a measure is only for the sizes named here, and not below its `popullsia_min`. They also have at least one measure for each kind of city (`profili`) in `[profiles]` of `profiles.toml`, and those required there by name (`always`: the flood plan in river cities).

The size of a bashki is its Degree of Urbanisation (Eurostat, OECD, UN), from INSTAT's class of each old local unit in `njesite-urbanizimi.csv`
(written by `urbanizimi.py`; census 2011): `qytet` when at least half of its people live in units classed as densely populated, `rural` when more than half
live in thinly populated ones, `ndermjetem` otherwise. `metropol` is a `qytet` of 500,000 or more, the OECD's line. The units' populations are weights
inside a bashki only (OpenStreetMap; `vleresim` = estimated); the parts of a merged bashki weigh as in the 2023 census.

`profili`, optional on the same rows: the kinds of city the policy matters most to, `port` (has a shoreline), `lumor` (on a river), `lumor-vogel` (on a small one), `industrial`,
`kufitar` (has an international border crossing), `brendshme` (inland), `malor`, `turistik`, `universitar`, separated by `;`. Empty means no difference. It does not exclude the others.
`rural` here marks what matters most to villages and farms: it is shown under the mostly rural size, not as a kind of city. `extra` in `profiles.toml` names the policies that are for their kinds of city only but do not count as the one
measure a programme must have for that kind. Which bashki has which profile
is in `profilet-bashkive.csv`, by the 61 old bashki, with the reason (a merged one has the profiles of all its parts). `lumor` has a rule: a named OpenStreetMap river, mapped for 8 km or more, passes within 2 km of the main town's centre
(extract of 2026-09-28; streams, `Përroi`, left out); Dimal and Vau i Dejës were added by hand, their towns are not in the extract under that name.
`lumor-vogel` replaces `lumor` where that river's basin is under 100 km², the "small" class of the EU Water Framework Directive (Annex II): it does not get
the flood plan by name, only when reports on the city support it, since floods there come from rain the drains cannot carry. Only Tirana has it (the Lana,
66.9 km², from Wikipedia; the Tirana river passes 2.5 km from the centre). Not every other basin was checked (Gjanica and Çorovoda were not found). A bashki
with no `port`, `industrial` or `kufitar` counts as `brendshme`, on a river or not. `malor` has at least 45% of its area above 600 m
(`malet.py`), `universitar` the seat of a public university; the programmes do not require a measure for these two or for `turistik`. Port, industrial, border and tourism, and which policies have which profile, are
Claude's, from general knowledge, with no source yet.

The matrix at /metodologjia/profilet/ (`src/data/bashkite/matrica.ts`) has a row per bashki and a column per profile, and a bashki can have several. There
city, town (`ndermjetem`) and rural areas are not exclusive: a bashki has each one where at least 20% of its people, or 20,000 people, live. The
limits are Claude's. `brendshme` has no column. The draft programmes and the filters on /politikat/ still use the single size above, and `brendshme`.

`scripts/local_elections/countries/albania/kryera.csv` lists what a bashki has done, from public sources: `bashkia` (as in the new map), `politika`, `gjendja`, `pse` in one sentence, `viti`, `premtimi` (ids of the `evrope` rows it answers, with `;`), `burimi` (a link), `vertetuar`.
- `gjendja` is about the policy, not the single work. `po`: done, one row; it is then left out of that bashki's programmes and suggestions, and the test says why. `pjeserisht`: one part or one work is done
  (a street, a school, one stretch of a promenade); it can still be suggested, with a note on its card; several rows are allowed, one per work. `jo`: built but not working; it changes nothing either.
- Every promise Faktoje found kept (last verdict `po`) that supports a policy of ours needs a row here; the build stops if one is missing. Done or partial is Claude's judgement, 30 December 2026, unconfirmed.
- `vertetuar` names who outside the project confirmed the row; empty until someone does. The rows are also listed on /politikat/premtuar/#punet, and stay out of the ratios there, which are Faktoje's.
- Core policies cannot be listed.
No policy is kept by hand in one bashki. The same rule holds everywhere: the policies with most points come first (`scoring.py`), and a case or report about
that very bashki gives points. To make it count, tie the case or report in `evidence.csv`.

## Who was elected

`garat.csv`: one row per candidate or list of the `evrope` rows, tied to them by `shteti`, `viti`, `qyteti`, `kandidati` and `partia` as written there. `fitoi`: `po` when the
candidate became mayor, or headed the city government, in that election; `jo` when someone else did; empty when there was no such race (a list for the council, a mayor the state
appoints) or no source was found: never fill it from memory, `burimi` is required. `deri`: the year they left office, when known. A new proposal from a new candidate needs a row; the build names
how many are missing and counts them as unknown. First filled on 29 December 2026: Albania 2023 from KQZ, earlier Albanian elections from Wikipedia and the Mandatet sheet, Kosovo from
the trackers (they follow only elected mayors), the rest from Wikidata and Wikipedia, matched by name and not checked by a second person.
/politikat/ shows how many candidates were elected out of those whose result is known (26/67), one per race; the list stays in order of proposals. The sort `?rendit=mire` multiplies the two, proposals × elected candidates, so a policy needs many of both to come first.

`premtimet-faktoje.csv`: one row per verdict in Faktoje's three reports (40 each, four per bashki; the counts match the reports' tables). 18 verdicts were replaced by a later report, so a ratio
counts only `i_fundit = po` (102 promises, 98 of them by elected mayors). `propozimi` ties a verdict to its `evrope` rows; the build stops when the mayor or the last verdict differs from `politikat.csv`. A new report
means new rows here, `i_fundit = jo` on those it replaces, and the new finding in `shenime`. The 2022 report follows the mayors in office then: in Shkodër, Vorë, Dibër, Lushnjë, Rrogozhinë and Durrës those elected on 6 March 2022,
corrected on 29 December 2026. Himarë's four count for nobody elected: Goro lost in 2023 but governed, since Beleri never took office. Faktoje picked the promises, so a ratio is of a small sample.

For Albania, `src/data/politikat/premtimet.ts` adds what came of the promise. Two signs, kept apart: what Faktoje found (`shenime`), and whether the need the policy
answers (`needs.csv`, `rules.csv`) was still strong, by the limits of the programmes, in a figure measured after the year of the election and before the mayor left. Only figures an institution
measured, for the bashki the mayor governed, and that a bashki can change; never the map, age or poverty. A strong need is a sign, not proof of bad work.

## Which social groups come first

`grupet.csv`: one row per `plani27` and `tjeter` policy, one column per social group, `po` or `jo`. Tied to `politikat.csv` by `id`; `titulli` is only there to read the row, the site does not use it.
`po` when the policy names the group, is a service made for it (irrigation for farmers), or answers something the group clearly needs or uses more than other residents (street lighting
and childcare for women, a doctor nearby for older people); widened to this last case at the maintainer's request on 29 December 2026. A benefit that reaches the group only like everyone else is `jo`, so a policy with `jo` everywhere is for all residents alike. A policy that takes something from a group is `jo` too.
Claude's judgement from the titles and descriptions, 29 December 2026, unchecked. On 30 December 2026 the marks were compared across alike policies and with the full descriptions, and the missing ones added (Claude, unchecked). A new policy needs a row here: the build names those missing and those no longer in
`politikat.csv`, and stops only on a value other than `po` or `jo`. A new group is a new column plus its name in `socialGroups` of `src/scoring.ts`.
Read as `socialGroupsById`: the filter Përparësia on /politikat/ (`?grupet=`), the page /politikat/grupet/, and the groups a visitor puts first on /cilesimet/, which give a policy points for each one it puts first, up to 10. The programmes of `adapt.py` do not use it.

`prek` says whom the policy reaches, for the votes and the households: `te-gjithe`, groups joined by `;` (with `banore-fshatra` only those in the villages), an indicator in %, or `pa-shifer`; the full list is in `scripts/local_elections/households.py`. Empty: the groups marked `po`.
It differs from the marks because these say who gains more, and the filter needs that: street lighting is `po` for women but reaches everyone. A policy open to all residents is `te-gjithe`; one with conditions names only who can receive it (rent help: tenants).
Claude's judgement, 30 December 2026, unchecked.

`votat` narrows this for the votes only: `industria` when a policy is only for workers of industry and construction, or the ages of the children it is for (`3-5` for a kindergarten), so that only their parents count. Empty for the rest. The ages are Claude's reading of the titles, unchecked.

`grupet-treguesit.csv`: one figure per group that says how large it is in a bashki. Points of a chosen group = 2.5 × its figure here ÷ the figure of the median bashki, with the ratio kept between 0.5 and 1.5
and the result rounded to one decimal, so from 1.3 to 3.8 (`groupPoints` in `src/scoring.ts`). `treguesi` is an id of `data/generated/rules/indicators.csv`; `ana` is `vlera`, or `pjesa-tjeter` for 100 minus a percentage
(residents outside the city); `emri` is what the site writes; `pse` says how close the figure is to the group. A group not listed is worth 2.5 everywhere, and the site says there is no figure.
Six figures are by qark, the same for all its bashki (unemployment, jobs in agriculture, jobs in industry, tenants, Roma and Egyptians, households with migrants).
Higher education (15+) stands in for young professionals: across the 12 qarks it goes with the share of graduates aged 25–39 (correlation 0.995, census Tab. 1.15). Two groups have no figure:
artists (INSTAT counts them only for the whole country) and LGBTQ+ people (nobody counts them, and no stand-in should be made up). The voters' list was not used for the diaspora: `indicators.csv` keeps it out of choosing policies. The size of a group is not its need: the floor of 0.5 keeps small groups in. The choice of figures and the limits are provisional.

`grupet-familjet.csv`: how each group becomes households, for `scripts/local_elections/households.py`, which writes `data/generated/adapt/households.csv`: the households each policy affects in each bashki (`households`, `share` in %,
`unknown` for the groups nobody counts). The census has no households by the age of their members, so shares of residents are divided by how many of the group live together (`per_familje`). `pse` says which of these are only Claude's estimate
(29 December 2026, unchecked). `njerez` and `kush` say how the people of the group are counted and who they are, for `data/generated/adapt/groups.csv`: people and households of each group in each bashki, on `/<city>/#grupet`; the score does not use them. Its column `imputed` marks values a bashki has no figure for: artists are the national count spread by residents with higher education; any other gap gets the share of the other bashki together. LGBTQ+ people stay empty, because no bashki has a figure to go by. `everyone` is `po` for a policy no group narrows.
The share of the households gave the fifth part of the score on 29 December 2026; since 30 December neither they nor the votes do: the standard score has four parts, out of 40. The households are kept for a part on conservative voting, not active yet: until it is made, voter conservatism is taken as 0 (maintainer, 30 December 2026).

`votues` says how many people of a group can vote, for the columns `voters` and `votes_share` of both generated files. The votes are the voters × the turnout, which the visitor sets on /cilesimet/, 60% of the residents of 18 or more at the start (`TURNOUT` in `src/settings.ts`; maintainer, 30 December 2026); it moves no points. Families with children count the parents of the children aged 0 to 14, two per household; pupils are 0, and their parents are not counted (both: maintainer, 30 December 2026). `vota` counts the workers from all the employed, not only those in industry and construction (maintainer, same day); the households still use `treguesi`. The diaspora is 0: voting from abroad was introduced for parliamentary elections only (https://www.idea.int/data-tools/country-view/47/52), and its figure counts relatives who live here. Check again if the Electoral Code changes before May 2027. Turnout by group is not published, so every group is taken to vote as much as its bashki; this says how many voters a policy speaks to, not how many votes it wins. `votes_share` gives one point for each 10% of the votes, so 10 for a policy for everyone, but only once a visitor raises Votat on /cilesimet/, which starts at 0 (maintainer, 30 December 2026); the programmes of `adapt.py` do not use it. `votes_share` − `share` is the proxy planned for conservative voting. The values of `votues` are provisional.

## Columns of a measure

`perjashton` is a policy that contradicts it (set on both).
`grupi` is a name shared by policies that are much alike, set by hand; most have none. On the city pages (`adapt.py`) two of one group share
a place in the programme and count as one: the second is inside the card of the first, each with its own reason, target and evidence; the printed sheet names it beside the first. A group can have more than two. The statistics
under the list of /politikat/ name the policies for one service or need that stand apart in a programme: candidates for a group. A choice with the visitor's own weights (`src/scoring.ts`) follows it too.
Four columns say where and how a measure works. They are Plani27's judgement and no expert has checked them:
- `ndikimi`: what it changes in the service, one or more of `akses` (people can reach or get it), `cilesi` (how good it is),
  `cmim` (what it costs them), `qeverisje` (who decides and answers for it). A measure answers a need only of the same kind:
  free buses do not help a village with no stop.
- `kosto`, optional: the catalogue's bands (1 under €200,000, 2 up to €2 million, 3 above). Leave it empty rather than guess. An empty one is not shown.
  It is only information: no cost, big or small, has a say in which policies a bashki gets, or in the feasibility score (maintainer, 28 December 2026).
- `popullsia_min`: 0, 10000 or 50000, the size classes of SMP 2024. Below it the policy is suggested nowhere: not on the city pages, not in the test.
- `kompetenca_tjera`: other services it acts on in the same way.
Three more say how to tell whether it worked by the end of the mandate:
- `treguesi`: an indicator we already have (`smp:` for SMP 2024, otherwise a variable of `data/generated/layers/`), only when the
  measure moves it directly. Empty for most: they have no starting value, so the municipality measures one in its first year.
- `synimi`: one rule per indicator. `gjysma:90` halves the distance to 90; `gjysma:1:0.75` does the same but is never under 0.75, what the law asks for; `max:22` is at most 22; `min:100` is 100; `q3` reaches the best quarter of
  municipalities of similar size, `q1` the same where less is better (Tirana is grouped with the 50,000–150,000 class); `rritet` is more than today, the amount to be set
  by an expert. A municipality already there keeps its level.
- `matja`: what the municipality counts and publishes every year.

A policy in no programme is not an error by itself: it can be a political choice, lack a figure, or answer a need that another policy answers first. Each
run writes the policies in no city's programme, with the reason, to `scripts/artifacts/albania/adapt/never.csv`.

- `zonat.geojson`: the area each race was for, drawn on /politikat/#harta: the municipality, or the whole region where people voted for one
  (`zona` names it). © OpenStreetMap contributors, ODbL. Written by `zonat.py`; a new city needs its OpenStreetMap relation id there.
- `provat.csv`: whether a policy worked where it was tried, one study or review per policy of ours, shown as a label on the city pages and /politikat/
  (`src/data/politikat/provat.ts`). It gives no points and has no say in the programmes (maintainer, 30 December 2026). `shkalla`: `provuar` (a study measured the
  effect, before and after or against a comparison), `mundshme` (indirect: something similar, or no proof of the cause), `perzier` (a small effect, or on part of the aim),
  `paprovuar` (searched, no evaluation found: only here may the source be empty). A policy without a row shows as not checked yet: leave it out rather than guess.
  `gjetja`: what was found; `mase`: what it does not say about our policy; `i_lexuar`: `përmbledhja` when only the abstract or a summary page was read, as for all so far.
  The levels are Claude's judgement, 30 December 2026, unchecked by an expert.
- `literatura.csv`: guides, research and examples on how local programmes are written, what they contain and whether they matter,
  with what each means for ours (`per_programin`). `i_lexuar`: `po`, `pjesërisht` (key passages), `abstrakti`, or `jo` (only the
  reference or a search summary was seen: read it before citing). The site does not use it.

The political side of a policy is only shown; it does not choose the programmes (`scripts/local_elections/adapt.py`).

## How a direction gets its measures

Lists are counted, not rows: one party in one race counts once. A measure marks a direction when at least 3 of its lists propose
it and their share is at least 1.3 times the average share of the four. Each theme takes the two that mark the direction most (share × how far above
the average it is), or, where none does, the one its lists propose most. Measures with 3 or more lists in every direction go to all. Measures already in
the base (the city's own priorities and five points on clean government) are not repeated. The limits are at the top of
`measures` in `politikat.ts`.

## Services

`kompetenca` on the European rows: 821 took the service of the policy they support, the others were tagged from their English
summary by keywords and corrected by hand, once. It says what a proposal is about, not whether it is for or against: abolishing
a low-emission zone counts under air quality.

## Limits

- The workbook left every political column "Not assessed". The families in `partite.csv` are Plani27's, from general knowledge, with
  no source yet: `siguria` is `mesatare` or `e ulët`, never high. Check them before quoting a count.
- A family says who proposed a measure, not what the measure is: a conservative list can propose public housing.
- The right includes the radical right and the left the radical left, so both are treated the same way.
- The lists are not a census: 67 green, 68 centre, 200 left and 164 right, 74 without a direction (28 Dec 2026; a left-green list counts in both). Green and centre have fewer, so their shares move more.
- `eu-1526`–`eu-2074` (549 rows, 28 lists, 2023–2026) were read from the parties' own programmes, except Valencia (news reports). Each link opens the
  page of the PDF where there is one. A phrase of the original was checked to be on that page; the English wording, the service and the policy it
  supports are Claude's and no speaker of the language has checked them. Titles shorten the promise. One long programme can bring 40 rows, so count lists, not rows.
- `eu-2075`–`eu-2541` (467 rows, 37 lists, 21 cities, 2022–2026) were added the same way. Camden, Westminster, Uppsala, Toulouse and the Genoa
  centre-right come from summaries or news, not the full programmes; Bergen Høyre is a draft programme.
- `eu-2542`–`eu-2817` (276 rows, 27 lists, 23 cities) are from 2004–2019, chosen by kind of city (port, industrial, border,
  inland; many small). Some links are Wayback Machine copies. An old proposal shows what a party asked for then, not what it asks for now: filter
  by year, and expect some to be done, or overtaken by newer law. The city's kind is not a column; `profili` on the `tjeter` policies says it.
- `eu-2818`–`eu-3050` (233 rows, 20 lists, 18 cities, 2009–2019) add ports, border towns and farming areas, read the same way. Ports and coast: Livorno,
  Fano, Martinsicuro, Rostock, Kristiansand, Tromsø, Setúbal; border: Flensburg, Ceuta; farming: Jimena de la Frontera, Villena, Albacete, Dronten,
  Menameradiel, Hoeksche Waard, Haarlemmermeer, Vijfheerenlanden, Hollands Kroon. The policies they support have
  `rural` in `profili` when they are about farming or villages. Dronten and Menameradiel links are Wayback Machine copies; Jimena and
  Setúbal are Google Docs copies. Menameradiel is now part of Waadhoeke, whose area the map shows.
- `eu-3051`–`eu-3533` (483 rows) are from earlier local elections here and next door: Albania 2015 and 2023, Kosovo 2021, North Macedonia 2021.
  Only Lëvizja Bashkë (Tirana 2023) and VMRO-DPMNE (Bitola, Vinica, Petrovec, Demir Hisar) are the parties' own programmes. The other
  Albanian rows come from news reports or from Faktoje's reports on promises kept; Faktoje names the bashki, not the person, so the promise
  is given to the 2023 winner in the election commission's list. The Kosovo rows come from Democracy Plus: many began as residents' demands
  that the candidates signed. `shenime` says whether Faktoje or Democracy Plus found the promise kept, partly kept or not kept. Candidates' full lists are longer than what the news reported.
- `eu-3534`–`eu-4171` (638 rows, 30 new places) add Kosovo 2013–2025 (457), North Macedonia 2017–2025 (121) and Albania 2011–2019 (60).
  - Kosovo is mostly the GAP Institute's public list of mayors' promises (komunat.institutigap.org). It covers only the mayors who won, not
    their opponents. `shenime` has GAP's promise number and, before 2025, its finding on whether it was kept. The Gjilan 2021 Vetëvendosje
    programme was read in full; other candidates come from news.
  - North Macedonia: Levica (2017, 2025) and VMRO-DPMNE Pehčevo are the parties' own programmes. Levica's 2025 programmes share a
    template and name the same promises in several towns. The Albanian parties there (Tetovo, Gostivar, Čair) come from news.
  - Albania 2019 and 2022: from Faktoje's 2022 report, which checks promises of the mayors then in office. Many are about rebuilding after the
    earthquake and not all were made in the campaign. In six bashki the mayor was elected in the by-elections of March 2022, not in 2019.
    `eu-4210`–`eu-4221` (12 rows) complete Faktoje's reports: eight left out of 2022, and Himarë 2023.
  - Mayors with many short lists in one country weigh on the count of lists: Kosovo alone brings most of the new ones.
- `eu-4172`–`eu-4188` (17 rows, 13 places, 2021–2026) are about protected nature and the coast. They were added for `park-natyror-bashkiak`,
  `mbrojtje-zone-e-mbrojtur`, `pa-resorte-breg` and `akses-ne-plazh`, so they were looked for on that subject: most lists are green or left, and they say
  nothing of how common the subject is in Europe.
- `eu-4189`–`eu-4207` (19 rows, 9 places, 2020–2027) were looked for on hospitals, for `kushtet-ne-spital`, so they say nothing of how common the subject is.
  In Poland and Romania the city can own or fund the hospital; in Albania it cannot without the state. Asti votes in 2027: first proposals only.
- `eu-4208` (Leśna) and `eu-4209` (Massy) come from the same programmes, for `shtepia-e-prodhimeve` and `paga-sipas-pjesemarrjes`.
- `paketa-e-maleve-me-degjese` rests on one European proposal (`eu-4042`, no sale of state or municipal land), which is close to it but not the same claim.
- Which proposals support which measure was read and matched by hand, once, from the English summaries, not from the original programmes (except `eu-1526` on).
  1,279 proposals match no measure of ours: 1,152 are grouped into 288 `tjeter` policies, by hand, once, and 127 name no measure (30 Dec 2026).
- The Albanian texts are Plani27's wording for a bashki, not translations of one proposal.
