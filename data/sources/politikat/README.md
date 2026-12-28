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
  - A measure of the directions when `ndikimi` is filled in or a European proposal supports it; then also fill the columns below.
- `tjeter`: a policy proposed in Europe that is not ours. `titulli` is a statement of what would be done ("Transport publik edhe
  natën"), never a topic or a service ("Transporti publik"); opposite positions are separate rows. It needs `id`, `titulli`, `tema`,
  `kompetenca` and `madhesia`. It is only listed on /politikat/, never scored. To adopt it, add a `plani27` row and
  move its proposals from `politika_tjeter` to `mbeshtet`, then delete the `tjeter` row. Keep its `id`, so that links to it still work. Then give it a rule in
  `scripts/local_elections/countries/albania/rules.csv` and, when no need opens it, the problem it answers in `src/materials/problemet.ts`; run `npm run build`, which stops if one is missing.
- `evrope`: one proposal of one candidate, in English. `mbeshtet` names the policies of ours it supports (several with `;`), and
  `kompetenca` / `kompetenca_tjera` the service it is about. A proposal that supports none of ours names its `tjeter` row in
  `politika_tjeter`; with both empty it is listed under "Premtime pa masë konkrete", so give new imported rows one of the two. `perdoret = jo` (10 rows: not to be cited, or satire) is never counted.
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

`scripts/local_elections/countries/albania/kryera.csv` lists what a bashki already does: `bashkia` (as in the new map), `politika`, `pse` in one sentence, `burimi` (a link).
The policy is then left out of that bashki's programmes and suggestions, and the test says why; elsewhere nothing changes. Core policies cannot be listed.
`mbajtur.csv` beside it lists what the maintainer keeps in the programme of a bashki (`bashkia`, `politika`, `pse`): it is placed first on the city page, and the last of the
other policies gives way. It must answer a problem the bashki has.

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
  - Albania 2019: from Faktoje's 2022 report, which checks promises of the 2019–2023 term. Many are about rebuilding after the
    earthquake and not all were made in the campaign. Only Socialist mayors: the opposition boycotted that election. Shkodër is left out,
    because its mayor changed. Lushnjë, Rrogozhinë and Dibër name no person for the same reason.
  - Mayors with many short lists in one country weigh on the count of lists: Kosovo alone brings most of the new ones.
- `eu-4172`–`eu-4188` (17 rows, 13 places, 2021–2026) are about protected nature and the coast. They were added for `park-natyror-bashkiak`,
  `mbrojtje-zone-e-mbrojtur`, `pa-resorte-breg` and `akses-ne-plazh`, so they were looked for on that subject: most lists are green or left, and they say
  nothing of how common the subject is in Europe.
- `paketa-e-maleve-me-degjese` rests on one European proposal (`eu-4042`, no sale of state or municipal land), which is close to it but not the same claim.
- Which proposals support which measure was read and matched by hand, once, from the English summaries, not from the original programmes (except `eu-1526` on).
  1,527 proposals match no measure of ours: 1,362 are grouped into 317 `tjeter` policies, by hand, once, and 165 name no measure (28 Dec 2026).
- The Albanian texts are Plani27's wording for a bashki, not translations of one proposal.
