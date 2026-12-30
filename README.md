# Plani Flamingo

The election platform for the 2027 local elections in all 61 bashki of Albania. It began as Tirana27, an open-data
analysis of Tirana's 24 units, and now applies the same method to every municipality. Site copy is in Albanian.

It works like an app suite. The landing page has the way to a bashki, a map of the policies suggested for each one, and a table of the policies (`src/components/PolicyTable.astro`). The two share one set of filters, by bashki, theme, social group, impact and policy (`src/components/PolicyFilters.astro`, `src/policy-filters.ts`); in the table those on governance are hidden until asked for. Opening a city switches the
navbar to that city's "app": its name (a dropdown to switch to any other bashki), then **Situata**, **Kandidatët**,
**Plani** and **Raporto**. Every city uses the same template.

It uses the method of [Locals](../locals) and the design language of
[Revolucioni Flamingo](../flamingo-revolution-site/DESIGN.md).

The landing navbar is **Bashkitë**, **Shtresat**, **Fushata**, **Info** and the Raporto button. **Shtresat** (layers) holds
every statewide page with data or a map: Profilet, Ekonomia, Grantet, Shërbimet, Problematikat, Politikat and Zgjedhjet.
**Info** holds the pages that explain: Projekti, Metodologjia, Kompetencat and Të dhënat e hapura (with Të dhënat që mungojnë). One main concept per page, all
of them in the dropdowns, one section per family. The list is
`src/data/faqet/shtresat.ts`; the dropdowns and the strip under each page's title (`src/components/LayerNav.astro`) both read it. A
link to a part that became a page of its own is sent on by `src/components/OldAnchors.astro`.
The methodology (Info) connects a city's profiles to the policies that fit it, given its indicators.
A new page with data or a map goes under Shtresat, one that only explains under Info: a line in that file, and `<LayerNav family="…" />` in the page.

## Pages

| Route | Content |
| --- | --- |
| `/` | Landing: what Plani Flamingo is; who governs each bashki; a timeline of scandals and events; all 61 cities by county (filterable); ranking; **Mbështetësit** (`#mbeshtetesit`): the parties and movements invited to take the plan into their programme, each "E ftuar" until it accepts (edit `src/data/faqet/endorsers.ts`: set `accepted` and `source`) |
| `/cilesimet/` | **Cilësimet** (the sliders icon in the navbar): the visitor's weights, bashki and level of detail, kept in their browser only (`src/settings.ts`), under three headers: the scoring (`#vleresimi`), optimising for the elections (`#zgjedhjet`: groups, earlier promises and political direction, which give no points until chosen, the turnout the visitor expects (60% at the start, `TURNOUT` in `src/settings.ts`) with a table of the votes of the groups, which moves no points, and conservative voting, not active yet; new settings of this kind go here) and the bashki and view (`#pamja`). The weights (Profili, Treguesit, Problematikat, Raportet, Votat, what each is made of, such as OpenStreetMap, the status of a case or who wrote a report, and the political directions) all start at 100% and can only be turned down; directions that weigh the same are neutral. The visitor can also put social groups first: a policy (`data/sources/politikat/grupet.csv`) gets about 2.5 points for each chosen group it puts first, up to 10, more or less by how large the group is in the bashki beside the median one (from 1.3 to 3.8; one figure per group in `data/sources/politikat/grupet-treguesit.csv`, 2.5 without one), and these lead the list on /politikat/. The promises of those elected in the bashki, or in one merged into it, are an optional part, at 0% until the visitor turns it up (`promisePoints` in `src/scoring.ts`): +10 when Faktoje found the promise not kept, +5 when nobody checked it but the need stayed strong during the mandate, 0 when kept in part, −10 when kept, the mean of several, nothing when unknown; only the policies with such a promise move. Once one is changed, the policies suggested on the landing map (`/data/pikezimi.json`) and on /<city>/ are the programme of `adapt.py` moved by those weights (`choose` in `src/scoring.ts`: it starts from `order` in `scores.csv`, and a policy goes up or down by the points it gains or loses; the build checks that no change gives the programme itself; what the kind of bashki must have keeps its place; policies for the same service or need count less as `similar` goes down, and two that contradict each other never go together); the memo, the Excel of a bashki and the campaign materials keep the standard programme; a direction scores a policy by how many of its party lists propose it in Europe, and the one that weighs most also lists its own measures first on /politikat/. A bashki can have weights of its own: the button beside its name on `/<city>/` opens a popup with the same fields (`CitySettings.astro`; the form, one for all, is `/cilesimet/pjese/bashkia/`). Only what differs from the general weights is kept (`bashkite` in the stored settings), so the rest goes on following them; they count on `/<city>/`, on the landing map and in the example of `/metodologjia/shembulli/` (`weightsFor` in `src/settings.ts`), while `/politikat/` uses the general ones. The bashki opens the tools and materials on it. Mark a part `data-detaj` to leave it out of the simple view |
| `/<city>/` | **The one page of a bashki**. On top the policies suggested for it (`src/components/CityPolicies.astro`, `src/data/politikat/pershtatja.ts`, from `data/generated/adapt/programmes.json`): why here, where to start, the 2031 target, the money, which sides of the political spectrum propose it in Europe with examples (`PolicyElsewhere.astro`; the bar on the closed row, as on /politikat/: `SpectrumBar.astro`), the full reasoning, residents' votes; in a tab per kind (`#te-vecanta`, `#sipas-llojit`, `#te-perbashketa`, `#berthama`, `#jashte`). Below, one section with a tab per layer: `#profili`, `#grupet` (people and households of each social group: `CityGroups.astro`), `#kompetencat` (treemap of what the bashki holds or shares, coloured by our figures: `CityCompetences.astro`, links in `scripts/local_elections/countries/albania/competences.csv`), `#ekonomia`, `#grantet`, `#raportet`, `#sherbimet` (`#harta`, `#renditja`), `#performanca`, `#problematikat` (`#skandalet`), `#zgjedhjet` (candidates `#k-<id>`, `#historia`, `#keshilli`), `#treguesit`. A link to anything inside a tab opens it. An old bashki that merges points to the merged one for its policies |
| `/<city>/kartat/<id>.png` | One share card, 1080 × 1350 (Instagram 4:5), built at build time from the same tree as the HTML card (`src/cards/`); the cover card is the city's `og:image` |
| `/<city>/kandidatet/`, `/<city>/programi/` | Moved into `/<city>/`: they send visitors on with their anchor |
| `/<city>/memo/` | **Memo**: the programme of one city on one A4 page, for the candidate (Tirana first; the list is `ready` in `src/pages/[city]/memo.astro`): the programme of `/<city>/` (`adapt.py`): each policy with why it is there, today's figure and the 2031 aim, the core, what the municipality can afford, limits. The same in every view; the advanced one adds what each policy rests on |
| `/<city>/programi/<unit>/` | One unit (njësi): planned interventions, priorities from the data, profile, focused map, peers |
| `/performanca/` | **Performanca** (Shtresat menu, Shërbimet): the 61 bashki compared on AMVV's SMP indicators, table and map (`src/components/CompareBars.astro`) |
| `/zgjedhjet/` … | **Zgjedhjet** (one component, `src/components/Elections.astro`, with a `view` per page): `/zgjedhjet/` who governs today, on the map, which also shows the scandals and the promises elected mayors kept (out of those checked); `perditesimet/` the updates; `bashkite/` all 61 races and who held them since 2015; `lekundja/` the swing index (`src/data/zgjedhjet/swing.ts`); `historiku/` every cycle since 2000; `historiku/bashkite/` each bashki cycle by cycle |
| `/politikat/#shqiperia` | **Çfarë i duhet më shumë çdo bashkie** (a part of Politikat): the 46 bashki of the new map by the first policy of their programme, or by how many policies have a high need; a click opens the programme |
| `/politikat/test/` | **Testo politikën** (Shtresat menu, Politikat): pick a bashki and one of our policies (`?bashkia=`, `?politika=`) and see whether it applies there and is a good suggestion, in a 2×2: kind of bashki with the conditions, the problem it answers (how bad, and beside the other bashki), cases and reports, place in the programme; then the rules that acted on the pair (limits, figure here, effect) and the sum. The policies are listed with their answer, with a search and filters by answer and by what supports them (indicators, reports, documented cases, profile). The answer follows the rules of `rules.py` and `adapt.py` (`state`, `holds` in `scores.csv`), not the points or the visitor's weights; it is put together in `src/data/politikat/testi.ts` and fetched per bashki from `/data/testi/<slug>.json` |
| `/politikat/harta/` | **Në hartën e Evropës** (`src/components/PolicyMap.astro`): the European proposals on a MapLibre map, by area, service, side and year. Each race is drawn over the area it was for (`data/sources/politikat/zonat.geojson`) |
| `/politikat/partite/` | **Sipas krahut politik** (`src/components/PolicyParties.astro`): which services left, green, centre and right lists speak about in local campaigns, over all cities or in one (`?qyteti=`, `?sherbimi=`), with the proposals |
| `/politikat/premtuar/` | **Premtuar më parë** (Shtresat menu, Politikat): what candidates in Albanian local elections (2011–2023) proposed before, by policy: who, whether they were elected (`data/sources/politikat/garat.csv`), what Faktoje found, and where the need stayed strong while they were in office (`src/components/PromiseTable.astro`: a table with a search, several choices per filter and a sort, `?kerko=`, `?tema=`, `?gjendja=`, `?bashkia=`, `?partia=`, `?viti=`, `?rendit=`). On `/<city>/` the same promises are inside the policies (red dot) and in the tab Premtuar më parë, which is there only when some were found. `src/data/politikat/premtimet.ts` |
| `/politikat/grupet/` | **Grupet**: the social groups by area, with the number of policies that put each group first (`data/sources/politikat/grupet.csv`); below, the policies of the chosen group, what they change and the groups they are shared with. Same policies and filters as `/politikat/` (`?grupet=`, `?tema=`, `?lloji=`) |
| `/politikat/` | **Politikat** (Shtresat menu; `/rekomandimet/` redirects here): our policies that candidates in European cities proposed too, in one list (`data/politikat.csv`), the most proposed first. A row is only the policy, the sides whose party lists proposed it, as colours, and the number of proposals; 🦩 marks the few that carry a demand of the protest itself (`demandedPolicies` in `src/data/faqet/methodology.ts`). `#F1`–`#F3` show one basic of the plan. The proposals that support none of our policies are in the same list, one row per public service, marked as not ours yet. Policies of ours without a European proposal (`mbeshtet`) are not listed; they stay in the data and in the city programmes. A row opens a popup with everything we have on the policy: its Flamingo principles, the parties, the proposals linked to their source (`#<id>` opens one); the pink of its left edge is stronger the more often it was proposed. One search, which also finds European cities and parties, a row of filters (`?lloji=`, `?tema=`, `?grupet=`: the social groups it puts first, `?parimi=`, `?mbeshtet=`: the side that proposes it clearly more often; `tjeter` is independents, local lists and parties without a clear side) and a sort (`?rendit=`). Below, folded: all the European proposals by side and on a map. Residents vote on each city's Programi page, not here |
| `/aksesi/` | **Aksesi** (Shtresat menu): the homes that reach each service on foot, from OpenStreetMap, per bashki (the 46 on the national map, by the summary or by one service) or per njësi (`?bashkia=<slug>`: that bashki's access map), each with its table |
| `/qendrore-lokale/` | **Kompetencat** (Info menu): who is responsible for each public service, the same for every bashki. One treemap: a group per field, a block per competence sized by the concrete services people can ask for, coloured by who is responsible, year buttons (2001 to today) that recolour it. Search and filters take everything else off the map and the rest grows. Then the scale on e-Albania, and what was given to and taken from the bashki, by year. Data: `data/sources/kompetencat/` |
| `/qendrore-lokale/historiku/` | **Çfarë ndryshoi** (Info menu, Kompetencat): what moved between the bashki and the centre since 2001. The full lists of services, bodies and laws are in the catalogue |
| `/ekonomia/` … | **Ekonomia** (Shtresat menu): the 46 bashki side by side, a map and a sortable table per page. `/ekonomia/`: active enterprises, per 1,000 residents and since 2021 (INSTAT); `/ekonomia/bizneset/`: the business mix and what each bashki has more of than the country (OpenStreetMap, shares only); `/ekonomia/ndertimi/`: building permits 2023–2025 (INSTAT); `/ekonomia/puna/`: age, education and returns per bashki (Census 2023) and the labour market per qark; `/ekonomia/ndryshimi/`: change since 2021 (INSTAT); `/ekonomia/financat/`: own revenue, transfers, investment and unpaid bills (AMVV 2024, weighted for merged bashki in `src/data/treguesit/financat.ts`). INSTAT's GeoData Hub tables (wages, farming) are linked from `/ekonomia/#instat`, not copied: CC BY-NC-ND. A click opens the Ekonomia section of the city page. Data: `data/sources/ekonomia/` and `data/sources/pikat/`, joined in `src/data/treguesit/ekonomia.ts` and `src/data/treguesit/ekonomia-harta.ts` |
| `/grantet/`, `/grantet/politikat/`, `/grantet/treguesit/`, `/grantet/skemat/` | **Grantet**: where the money went, a map and a table by bashki, field or policy (`#tirane`); our policies with their need indicators, projects and schemes; projects against need, per bashki; and the schemes a bashki can apply to with their rules, open ones first. Data: `data/sources/grantet/` (see its README), read by `src/data/politikat/grantet.ts` |
| `/studimet/` | **Studimet** (Shtresat menu): studies, plans, audits and reports on the bashki by development agencies, international organisations and Albanian institutions. A map of how many name each bashki, and one table with what each document finds and which of our policies it supports, grouped by institution, field or kind (`#tirane`, `?institucioni=KLSH`; `src/components/StudyTable.astro`). Data: `data/sources/studimet/` (see its README), read by `src/data/politikat/studimet.ts` |
| `/te-dhenat-qe-duhen/` | **Të dhënat që mungojnë** (Info menu, Të dhënat e hapura): the figures still needed to judge the policies in each bashki: which policies wait for each, how many bashki have it today, who holds it and how to get it (`?bashkia=tirane`, `?tema=`, `?si=`). Data: `data/sources/te-dhenat-qe-duhen/` (see its README), read by `src/data/politikat/duhen.ts` |
| `/fushata/materiale/` | **Materiale** (Fushata menu; `/fushata/` and the old `/fushata/plani/` redirect here, `/fushata/vullnetaret/` to `/raporto/#bashkohu`): the materials editor (`src/components/MaterialEditor.astro`, `material-editor.ts`). 1. pick a bashki of the 2027 map, 2. pick a material of `catalogue` (`src/materials/materials.ts`), 3. pick its policies (menu Politikat: the whole list, each with the problem it answers in that bashki, from `src/materials/politikat.ts` as `/data/materiale/<slug>.json`) and change its texts, 4. download. The preview and the file (PDF for print, 300 dpi with 3 mm bleed and TrimBox / BleedBox; PNG for screens) are drawn in the browser by `src/materials/client.ts`. The choice is kept in the address (`?bashkia=<slug>&material=<id>`); edits are kept in the browser, per bashki. The Anketa group is a paper survey on the policies of the bashki (`designs/anketa.ts`: questionnaire, tally sheet, how to ask), folded and out of the ZIP until ticked; the site collects no answers. Below: the identity (logos, colours, fonts) |
| `/<city>/materialet/` | Redirects to the editor with that bashki chosen |
| `/rreth/` | **Rreth Plani27** (Info menu): a community campaign for the 2027 local elections; what it does, what happens to reports, principles, how to help, FAQ |
| `/licencat/` | **Licencat** (Info menu and footer): the full licence of the campaign materials, then the licences of the data, code and photos; from `src/licencat.ts` |
| `/raporto/` | **Raporto** (the navbar button): one page, two short forms, each of which writes an email the visitor copies and sends, and a closing call. `#problem`: a problem of a bashki (`?bashkia=`, else the one in Cilësimet), with an optional topic, place, location and link; `?at=lat,lon` / `?njesia=` bring the place picked on /harta/; published on /harta/ after review. `#korrigjo`: what is wrong on the site, about a policy, a block or any information (`CorrectionForm.astro`): the link of the page is an open field, and the text starts with what it is about (“Për: …”), both filled from the page and part the visitor came from (`src/korrigjo.ts`); links to it are on each policy, after each list of policies, on each documented case, service of Kompetencat and of /harta/, data page and data tab of a city. `#bashkohu`: the call to join |
| `/te-dhenat/katalogu/` | **Katalogu i të dhënave** (Info menu): every dataset, and the source PDFs in a second tab (`?pamja=dokumentet`, `&te=<dataset>` for one dataset's), with one search and bashki filter |
| Old addresses | `/ekspertet/`, `/metodologjia/koncepti/`, `/metodologjia/detaje-teknike/`, `/zgjedhjet/te-ndryshueshem/` and `/te-dhenat/dokumentet/` send visitors on with their `?params` and `#anchor` (`src/components/Moved.astro`); `/programet/` is a redirect in `astro.config.mjs` |
| `/metodologjia/` | **Si llogaritet** (Info menu): the method and its limits, step by step. Each step has its pseudocode folded under it (`src/data/faqet/pseudokod.ts`); then the tag rules, how to reproduce it and the protocols |
| `/metodologjia/profilet/` | **Profilet e qyteteve** (Shtresat menu, Profilet): a map (`#harta`: colour = settlement, letters = sea, river, industry, border, mountain, tourism, university; or one profile at a time) and a matrix with a row per bashki and a column per profile (metropolis, city, town, rural areas, sea and port, river, industry, border, mountain, tourism, university); a bashki can have several. Each profile's header opens the policy matrix with its policies (`src/data/bashkite/matrica.ts`). The programmes use one size per bashki, and its kinds (`[profiles]` in `profiles.toml`) |
| `/metodologjia/matrica/politikat/`, `/metodologjia/matrica/bashkite/` | **Politikat dhe treguesit**, **Bashkitë dhe treguesit** (Shtresat menu, Treguesit): columns are indicators under their group's name, rows are policies (a mark: shows the need, condition, or only clarifies how or where) or bashki (every indicator we have), with their profiles as badges. One component draws both, with the same filters, kept in the address (`src/components/Matrix.astro`). Rules in `scripts/local_elections/countries/albania/` (`indicators.csv`, `needs.csv`, `rules.csv`), computed by `python3 -m local_elections.rules`, read by `src/data/politikat/rregullat.ts`. Draft: the programmes do not use them |
| `/metodologjia/profilet/njesite/` | **Profili i çdo njësie** (Shtresat menu, Profilet): the built form of each administrative unit, Tirana only for now. The city in 200 m cells of six types, on a map; per unit (`#<unit>`) its mix and five figures against similar units. Computed by `python3 scripts/local_elections/morphology.py` (not part of `npm run analysis`; needs GDAL, shapely, numpy) into `data/generated/morphology/`, read by `src/data/bashkite/morfologjia.ts`. Draft: nothing else uses it |
| `/metodologjia/programi/` | **Si ndërtohet programi** (Info menu, Metodologjia): the five steps of `adapt.py`, then the programme of any bashki as problem → policy → reason (`?bashkia=`) |
| `/metodologjia/shembulli/` | **Një shembull** (Info menu, Metodologjia): a worked case for any bashki (`?bashkia=`, else the visitor's own, else Tropojë). Ten policies with their points, and the three questions that leave three. One rule picks the ten everywhere (`src/data/politikat/shembulli.ts`): the first three places of the programme and seven left out for different reasons; points, reasons and choice are those of the programme. Each bashki comes from `pjese/` (`ExampleCity.astro`). Then what was promised there before (`premtimet.ts`): of the ten, with what the optional part Premtimet would give, and the others folded by outcome. The last part moves the weights of `/cilesimet/` and shows a table by points (`src/ranking.ts`): the first fifteen that can enter, with their place among all, any other of the ten or of the first three places, and ▲▼ against the standard weights. The first three places are in; an alike policy with at least as many points as the third place shares one of them. Those that cannot enter whatever their points stand below, without a place. It is about this table only: the programme is chosen by `choose()`. `npm test` after a build (`scripts/check-ranking.ts`) checks its rules in every bashki with 223 settings, in about 20 seconds; nothing there is kept. The questions repeat the limits of `choose()` in `adapt.py`: change them together. The build stops if a bashki does not give ten policies with three in |
| `/metodologjia/qendrueshmeria/` | **Sa i qëndrueshëm është** (Info menu, Metodologjia): how much the programmes change when the limits, settings and figures do, which policies of each bashki hold (`?bashkia=`), and the gaps of the method. Computed by `npm run sensitivity` (`sensitivity.py`, a minute or two, not part of `npm run analysis`) into `data/generated/sensitivity/`, read by `src/data/politikat/qendrueshmeria.ts`. Run it again after a change in the method or the data: the build names the bashki whose programme has changed since. The gaps on the page are written by hand |
| `/te-dhenat/` … | **Të dhënat e hapura** (Info menu): the sources and how to reuse them; `openstreetmap/` how to improve the map and where it is thin (`/kontribuo/` redirects here) |
| `/harta/` | **Harta**: everything on one full-screen workspace map (as flamingo-map). The bashki coloured by who governs, scandals and events, or the access index; citizen reports as a bubble per bashki (count, coloured by status) and pins when zoomed in; for the selected bashki, its njësi and its services. A floating panel holds the layers, the profile of the selected bashki (mayor, index per pillar, scandals and events, links) and the feed of reports. Street, satellite (Esri), satellite with labels and topographic base maps. `?bashkia=<slug>` opens one bashki, `#r-<id>` one report. Last item of the navbar's **Motivimi** menu |
| `/flamingot/` | **Flamingot** (Motivimi): the 2026 Flamingo Revolution that Plani27 grew out of, on one page: the protests day by day with coverage (`src/data/faqet/protests.ts`, `#protestat`); the demands, kept in step with flamingo-revolution-site (`#kerkesat`); every documented scandal in the 61 bashki, newest first, with counts by stage and by bashki (`#skandalet`); and the bridge to Plani27 (`#plani27`). `/protestat/` and `/skandalet/` redirect to their section |
| `/problemet/arkitektura/` | **Arkitektura**: the 72 projects by foreign studios that the Art Crime edition of Flamingo Dossier shows (`data/sources/dosja/arkitektura.py` → `arkitektura.csv`, `src/data/problemet/arkitektura.ts`), on a map and in a searchable list. A working inventory, not cases |
| `/problemet/` | **Problematikat**: the documented cases of Flamingo Dossier (`data/sources/dosja/`, copied from that repository), in one compact list like Politikat, convictions first and 15 at a time, filterable by bashki (`?bashkia=`, `kombetare` for the national ones), status (`?statusi=`), topic (`?tema=`) and period (`?koha=`), sortable (`?rendit=`), `#<id>` opens one, each with its sources, under a map that counts by bashki the cases the filters leave (a click picks a bashki). Residents' reports are on `/harta/`, which enters the menu once one is published. `/raportime/`, `/raportimet/`, `/problematikat/` and the old `/problemet/harta/` redirect here |
| `/data/harta.json` | What the map shows per bashki: mayor, index, scandals, events, service corrections, reports |
| `/data/raportime.json` | The published reports as open data, built from `reports` in `data/editorial/sheets.json` |

**Simple view.** What everyone sees at first: the main pages in the menu, seven tabs of data on a bashki's page, and the policies without points, spectrum and method. A switch at the end of the page and in the menu shows everything and is remembered; no page is removed and no point changes. `START_DETAIL` in `src/settings.ts` sets the first view (`mesatare` = everything). To leave a part out of it, put `data-detaj` on the element, `extra` on a tab (`Tabs.astro`); a page of the menu stays only with `core: true` in `src/data/faqet/shtresat.ts`. A link to a part left out still opens it.

**Light pages.** The CSV files are read only when the site is built; a page never fetches one, except the explorer of a dataset. What a reader may never open is not in the page either: it is a small HTML file under `pjese/`, written by the same component (a `part` or `detail` prop) and fetched by `src/lazy.ts` when its tab, popup or view opens. So far: `/<city>/pjese/vleresimi/`, `/<city>/pjese/kompetencat/` and `/<city>/pjese/te-tjera/` (only with weights of the visitor's own), `/cilesimet/pjese/bashkia/`, `/politikat/pjese/<id>/`, `/problemet/pjese/<id>/`, `/te-dhenat/katalogu/pjese/dokumentet/`. The European proposals of `/politikat/harta/` and `/politikat/partite/` are one shared file, `/data/evropa.json`, and the search of `/politikat/` reads `/data/politikat-kerkimi.json`. To add one, put `<LazyPart src=… />` in the page and a page with `export const partial = true` at that address; styles stay with the component, which the page must import.

City slugs are the municipality name without diacritics: `tirane`, `durres`, `shkoder`, `malesi-e-madhe`…
The old Tirana27 addresses (`/njesite/…`, `/programi/`) redirect to `/tirane/…`.

## Campaign materials (`src/materials/`)

- `kit.ts`: what every material shares: formats (A3, A4, A5, DL, A4 sheet, post, square, story, cover), the palette, the page frame, type, logo, QR, and the editable text fields with their defaults (`textFields`, `defaultTexts`).
- `facts.ts`: a city's facts (up to three problems in figures, each with the policy that answers it; up to ten policies; the sources), sent to the editor as JSON. They come from the same programme as `/<city>/`: `scripts/local_elections/materials.py` writes `data/generated/adapt/materials.json`, with the sentence of each indicator from `countries/albania/phrases.csv`. An indicator with no row there is never printed.
- `designs/<id>.ts`: one file per material, a function from the city's facts and texts to its pages, or, for a text material such as the pinned post (`postimi-fiksuar.ts`), to its text, shown with a copy button.
- `materials.ts`: `catalogue`, one entry per material (group, name, how to print, where used, `design` or `text`, `checked`). The editor reads only this.
- `client.ts` and `pdf.ts`: draw a material in the browser (satori, then a canvas) and put the pages in a PDF of the exact size.

Nothing is built per city. To add a material (a new leaflet, a sticker sheet, a story…): draw it in `designs/`, list it in `designs/index.ts`, add an entry to `catalogue`. It shows as *Prova* until you set `checked: true` after checking it on paper. An entry without `design` or `text` is listed as *Në përgatitje*.

## The profile of a city in Excel (`/<city>/profili.xlsx`)

One file per bashki of the new map, built with the site from the same data as its page: Selection, City, Settings, Policies, Problems, Indicators,
Reports, Rules, Units, Texts and Materials. Change it, then import it on /fushata/materiale/ (the box above the editor): every material is made from it, in
the browser, ready as a ZIP. Selection says, by id, which policies are in, in which order, the problem each answers, and the materials of the ZIP; the other sheets are the data; the pink sheets reach the materials, the grey ones are
for deciding. The sheets, columns and reader are in `src/materials/profili.ts`, the writer in `src/pages/[city]/profili.xlsx.ts`. A page
from an uploaded file does not exist yet; `formati` in City says which version of the format a file has.

## Planifikojmë (planning board)

**`/planifikojme/`** (navbar: Fushata → Harta; `/board/` redirects here) is the planning map in the browser, built with MapLibre and Terra Draw: pick a bashki of
the 2027 map (`?bashkia=<slug>`) and draw points, lines, areas, rectangles, circles or freehand shapes, in a colour,
each with an optional note shown on the map. Under it lies satellite, satellite with names, the street map or nothing,
and the city's data from `/data/cities/<slug>.json` as layers (border, njësi, names, cells without services, each
pillar's services), each shown or hidden from the Shtresat fold; the protected areas and the Mountain Package bashki
can be laid over them too, and Politika colours the map by one election layer (from the same data as `/zgjedhjet/`):
over every bashki the mayor's party, the 2023 council majority, the 2027 swing index or the documented scandals; over
the njësi of the open bashki, who won each old unit in 2011, 2007 or 2003. A click on a shape says what it is. While a Politika layer is on, the
service cells are hidden (their red reads as PS) and come back when it is off. A picked drawing is measured (area, length, or coordinates), and for an area the panel counts
the cells without services inside it, the services most often missing there, and each pillar's services inside. The
page looks like `/harta/`: one small panel floats at the top left and folds into a "Planifikojmë" button. Drawings are in real
coordinates and stay when another bashki is opened. Nothing is stored: they are downloaded as GeoJSON (with their area
or length, and opened again with ⤒) or as a picture.

## What is computed and what is written

**Computed** (`npm run data`, from OpenStreetMap): for every residential building, whether one service of each of seven
pillars is within walking distance. These are kindergartens, schools, health, parks, play and sport, public transport,
and culture. Results are given per unit, city and country. Rules, distances and weights are in `src/data/treguesit/pillars.ts`.
The data drives the access index, the map, the "main problems" cards and each unit's priorities.

**Written by the team**: `data/editorial/sheets.json`, edited by hand and committed. It is one object per bashki (its slug), each with
the lists below; the types and the allowed values are in `src/editorial/types.ts`. Every field is optional. The import from
Google Sheets that used to write this file was removed on 2026-12-29.

- `program`: the city's own commitments, one per pillar. Without a title it falls back to the national text (`src/data/politikat/program.ts`).
- `units`: concrete interventions and a note per unit (by its slug).
- `candidates`: the mayor in office and everyone running (`side`: `ours`, `incumbent`, `other`), with an `id` that ties them to the
  rest and a `career`; also former mayors and past candidates (`former`), kept for the history and not shown in the race.
- `mandates`: who governed the bashki since 2015 (from, to, mayor, party, how they came to office). For 2019 the source gives only
  the winning party.
- `scandals`: **published only with at least one source URL**, optionally tied to `people` (candidate ids), with a `stage`.
- `events`: by-elections, resignations, dismissals and court rulings about who governs, also published only with a source URL.
- `pledges`: what a candidate or mayor promised and what became of it, only with a source URL. `problems`: documented problems.
- `services`: the team's corrections of the services OpenStreetMap has, only where something differs. `osm` is the id; `state`
  `nuk-funksionon` (closed: not counted, shown hollow on the map) or `nuk-ekziston` (wrong in OSM: left out); `quality` `e-mire` (100),
  `mesatare` (60) or `e-dobet` (30); `pillar`, `name` and `at` ([lon, lat]) override OSM. An entry without `osm` adds a service missing from OSM
  and needs `pillar` and `at`. Never write an example here: it counts in the access figures.
- `reports`: residents' reports, published on /harta/.

**Every candidate inherits the record of their party** in their own bashki: the mandates it held there and the
documented cases about its other mayors and candidates, plus a count of its cases elsewhere. A case counts against the
party of the people it is about, or against the `party` written on the scandal; coalitions in parentheses are ignored
and LSI counts as Partia e Lirisë. Kandidatët shows it under each candidate, apart from their own cases, and says that
it is not an accusation against them.

**Service corrections and quality.** The map applies the `services` corrections at every build. The access figures use them the
next time `npm run data` runs, because that needs the buildings: services that do not exist or do not work are left
out, and added ones count. Besides presence, each unit and city gets a `quality` per pillar. It is the 0–100 score of
the best rated service within walking distance of each home, averaged over the homes that reach a rated one (null if
none). `rated` is the share of homes that reach a rated service. Unrated services count for presence but not for
quality. Unit pages and the city's problem cards show quality where something is rated.

The full-screen map is at `/harta/`.

The rest is still written per city in `src/editorial/cities/<slug>.ts` (copy `tirane.ts`; types and rules in
`src/editorial/types.ts`): `summary`, `comparison` (positions per topic, keyed by candidate id), `elections` (past KQZ
results) and `pledges` (past promises with an outcome), both **published only with a source URL**, and `problems`.
Every field is optional, and the page shows "në përgatitje" for anything missing.

Use `status: 'draft'` (shown as a "Draft" tag) until the text is agreed.

## Reports and expert contributions

The two forms of `/raporto/` send nothing themselves. Each writes an email to `contactEmail` (`src/contact.ts`) from
what was filled in and shows it in a dialog (`src/email.ts`, `src/components/EmailDialog.astro`): the visitor copies the address, subject and
message, or opens them in their email program, and sends it from their own address, as on the mentoring site. The team receives it in the inbox;
to publish a problem on /harta/ it adds it to `reports` of the city in `data/editorial/sheets.json`, without personal details.

`scripts/apps-script.gs` is only needed for the votes on policies. To set it up: paste it in the Apps Script of a Google Sheet, run `setup`,
deploy it as a web app (execute as you, access for anyone) and set its `/exec` URL as `PUBLIC_REPORT_ENDPOINT`, in `.env` and in the
repository variables of GitHub. After a change deploy a new version, so the URL stays the same. It still accepts the submissions the
old forms sent, which the site no longer sends or reads.

### What a published report holds

`id` (its address is `/harta/#r-<id>`), `date`, `status` (open, in progress or fixed), `categories`, the text, and optionally the unit, place,
coordinates, link and reply. Categories and statuses are defined once in `src/data/problemet/reports.ts`, the fields in `src/editorial/types.ts`.
A report changes no figure.

## Data

The data build and the analysis are Python, in `scripts/local_elections/` (standard library only; see its README for
reproducing the method in another country). The site only renders what they write.

`npm run data` (the data build, `osm.py`) writes:

- `data/generated/national.json`: all cities and the country (build time)
- `data/generated/cities/<slug>.json`: the units of one city (build time)
- `data/generated/adapt/`: the one programme of each bashki of the new map (`adapt.py`, with the points from `scoring.py`, run by `npm run analysis`). `programmes.csv` is the plain table;
  `scores.csv`, `needs.csv` and `evidence.csv` hold the score of every policy and what it rests on; `households.csv` the votes each policy speaks to (points only once a visitor asks, 0 at the start) and the households it affects (kept for conservative voting, not active), and `groups.csv` the people and households of each social group (`households.py`); the two JSON files the reasons and the texts of the materials
- `public/data/albania.json`: municipality outlines for the national map (runtime)
- `public/data/cities/<slug>.json`: one city's unit outlines, services and 250 m gap grid, fetched by its map (runtime)

Units are the `admin_level=8` njësi administrative. Where admin_level 9 units cover a unit, they replace it (Tirana's
Njësia 1–11, Kamëz). A unit counts as urban when it belongs to such a split, has the municipality's name, or contains a
`place=town|city`. Which admin levels, name prefixes and alphabet these are is set in the `[osm]` table of
`scripts/local_elections/countries/albania/country.toml`.

`npm run analysis` (run by `npm run build` and `npm run data`) is one command, `local_elections site`. In order, it writes `data/generated/layers/`,
`rules/`, `adapt/` and `analysis/`. The last holds the country spec
(pillars, catalogue), the merged bashki, and the swing
index. The pillars are edited in the TOML files of the spec, and every policy, scored or not, in `data/politikat.csv` (see `data/sources/politikat/README.md`), not in `src/`.

### Code that reads the data (`src/data/`)

One folder per theme; a new module goes in the folder of its theme.

| Folder | What it holds |
|--------|---------------|
| `bashkite/` | The bashki and their units: the generated city data, the 2026 merger, borders, population, city and unit profiles |
| `treguesit/` | Figures per bashki: economy, finances, work, performance, budgets, the mapped services, the data catalogue |
| `politikat/` | Policies, competences, programmes and their scores, grants, studies |
| `problemet/` | Documented cases, what each race is about, citizen reports, quality marks |
| `zgjedhjet/` | Election history, parties, the swing index, the colours of the national map |
| `faqet/` | Content of the site itself: menus, campaign guide, deadlines, method pages |

`csv.ts` stays at the top: `csvRows` reads the source files as objects; `parseCsv` and `toCsv` serve the data explorer and the workbook.

## Running

Requires Node 22.18+, Python 3.11+ and, for refreshing data, GDAL (`ogr2ogr`).

```sh
npm ci             # reproducible install from package-lock.json
npm run dev        # http://localhost:4321
npm run build      # the analysis, then the static site in dist/
npm run analysis   # recompute data/generated/analysis/ from the spec, the data and the sheets
npm run data       # rebuild the data from OpenStreetMap (~3 min for the whole country), then the analysis
```

`npm run data` downloads the Geofabrik Albania extract to `.cache/` on first run (or set `FLAMINGO_PBF=/path/to.osm.pbf`,
for example to reuse the Locals cache; `--cached` reuses the layers already extracted in `.cache/`). The generated JSON is committed, so builds need no network.

The site's address and the repository it links to are not written in the code, so a fork publishes under its own name.
By default the repository is the one GitHub Actions builds (`GITHUB_REPOSITORY`) or, locally, the `origin` remote; the
site is its owner's GitHub Pages address (`https://<owner>.github.io`) and is served from `/flamingo-plan/`. Override
with `REPO_URL`, `SITE_URL` (with no path) and `BASE_PATH` (for example `/` on a custom domain); in GitHub Actions set
the last two as repository variables.

### Publishing

`.github/workflows/deploy.yml` builds the site and publishes it on GitHub Pages on every push to `main`. Once, in the repository: Settings → Pages → Source: **GitHub Actions**, and set the repository variable
`PUBLIC_REPORT_ENDPOINT` (the Apps Script web app URL) so votes work. The forms of `/raporto/` do not need it.

## Licences

Each kind of thing has its own; the site says them on `/licencat/`, from `src/licencat.ts`.

| What | Licence |
|---|---|
| Campaign materials | Our own "Licenca e materialeve Plani27" 1.0, full text on `/licencat/` (`clauses` in `src/licencat.ts`): non-commercial, credit Plani27, share alike, with conditions modelled on CC BY-NC 4.0 in our own words. Not Creative Commons, which cannot leave anyone out. Political parties and their affiliates (candidates, coalitions, forums, foundations, anyone working for them or on their behalf) need written permission from the contributors (info@flamingorevolution.eu) |
| Data from OpenStreetMap | © OpenStreetMap contributors, ODbL 1.0: every page credits it |
| Data Plani27 compiles (analysis, election records) | CC BY 4.0; values from OpenStreetMap stay ODbL |
| Data of institutions | Public data, name the source; per dataset in `countries/albania/datasets.toml` and on `/te-dhenat/katalogu/` |
| Analysis code (`scripts/local_elections/`) | AGPL-3.0 with a non-commercial term: [LICENSE](scripts/local_elections/LICENSE) |
| Photos and reports by others | Their authors' |
| Code of the site | Not decided yet |
