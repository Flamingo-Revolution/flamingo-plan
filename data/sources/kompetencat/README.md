# Kompetencat: shërbimet qendrore dhe lokale

Who is responsible for each public service, for [/qendrore-lokale/](../../../src/pages/qendrore-lokale.astro)
(`debatet.csv` only for the city workbooks, [scripts/workbook.ts](../../../scripts/workbook.ts)). The files are edited by hand; the page reads them at build time.

- `kompetencat.csv`: one row per service. `kompetenca` is `vendore`, `e-ndarë` or `qendrore`; `bashkia` and `qeveria`
  say what each side does; `kandidati` what a candidate can credibly promise; `referencat` the ids in the other file,
  separated by `;`. `ligji_i_lexuar`: `po` when the split was checked in the text of a law or official report, `jo` when it
  rests on general knowledge of the institution named in `baza` and still needs a legal reference.
  `financimi`: where the money comes from; the 2026 sector transfers are summed from `../buxheti/transfertat.csv`.
  `institucionet`: ids in `institucionet.csv` of the national bodies in the same field, main one first. Empty: none identified.
- `institucionet.csv`: one row per ministry, agency or regulator. `ne_listen_zyrtare`: whether the name was found in the
  Commissioner's list of public authorities of 1 July 2026 (`idp-2026`); the others are named in a law or official notice.
- `sherbimet.csv`: one row per concrete service a person or business can ask for. `niveli`: `bashkia` or `qeveria`; `ofruesi`: an id in
  `institucionet.csv`, or `bashkia-tirane`; `kompetenca`: the row of `kompetencat.csv` it falls under; `per_ke`: `qytetarë`, `biznese`,
  `grupe` (with `grupi` naming the group). `kontrolluar`: `po` when the name comes from the provider's own list (`burimi`), `jo` when it
  is general knowledge and still needs one.
- `shkalla.csv`: services on e-Albania per institution in 2023, from the KLSH audit; `gjithsej` is the total.
- `historiku.csv`: one row per service that moved, with the level before and after (`mungon`: not in the law yet) and
  who gained (`drejtimi`: `bashkia` or `qendra`, also when the level stays `e-ndarë`). The last `pas` of a service must equal its
  `kompetenca`; the build stops otherwise. Services without a row are shown at today's level for every year.
- `debatet.csv`: one row per question a candidate must take a side on, with why it is open, two possible sides and the rows of
  `kompetencat.csv` it touches. Written by Plani27; not positions of real candidates, which would need a source.
- `referencat.csv`: one row per article or report found, with what it says, its link, the date it was retrieved,
  whether its text was read (`i_lexuar`) and the services that use it (`perdoret_per`).

## Notes

- Retrieved 2026-12-26. Law 139/2015 is the copy updated to Law 38/2019; later amendments were searched for, none found.
- `kandidati` is Plani27's suggestion, not a quotation from a law.
- Which body meets the bashki in which service is Plani27's reading of the laws and of each body's mandate, not checked article
  by article; `ligji_i_lexuar` does not cover it. `cfare_ben` is a summary from general knowledge. They direct, fund, control
  or do the same work, so the page says "also works in this field", not that all of them take over the bashki's role.
- Diaspora is `e-ndarë`: Law 139/2015, article 29/1, gives the bashki a structure and information duties in coordination with
  the ministries, while Law 16/2018 names the national agency and the Coordinating Council.
- Water is `e-ndarë` although Law 139/2015 gives it to the bashki: the regional companies are at least 51% the ministry's.
- Building permits and local plans follow Law 107/2014 with the 2025 changes, which gave the national council (KKTU)
  permits in the coastal strip and on public property.
- The history lists changes in both directions. Until 2019 most went to the bashki (above all Law 139/2015); from 2020
  nearly all went to the centre. The number of changes depends on how services are split (water is three rows).
- e-Albania: the 2022 row moves no function from the bashki (`qendrore` before and after); the state's own counters in the
  cities closed. VKM 252/2022 binds institutions under the Council of Ministers; Law 43/2023 covers all public authorities.
  Building permits: only the application moved (2016), the mayor still decides. Whether civil registry offices still issue
  paper certificates was not confirmed, so `gjendja-civile` has no history row.
- The 2020 coastal change is inferred by comparing two consolidated texts of Law 107/2014, up to 2019 and before 2025.
- VKM 660/2007 and Law 29/2023 were not read, only found through search (`i_lexuar = jo`).
- Cycle lanes: no law read names them; the row rests on the bashki owning its local streets.
- Law 22/2018 (housing) was read in its 2018 text; the version with the 2023 changes could not be downloaded.
- Draft laws on accessibility, energy efficiency, climate and domestic violence were in consultation in 2025–2026; whether
  they were adopted was not checked.
- Economic development: Law 139/2015, article 28, gives the bashki plans, markets and small grants; the rows on regional
  development, strategic investors, economic zones and business improvement districts show who holds the larger tools.
- Law 9789/2007 (economic zones) was not found in Albanian; article 13 was read in the RCC's English text, article 4 only as
  cited in a 2025 government decision, so the row stays `ligji_i_lexuar = jo`.
- `sherbimet.csv`, bashki: the register of Bashkia Tiranë of 27 November 2026 (125 + 60 + 64 = 249, matching its own totals). Other
  bashki were not collected. Long names were shortened in a few rows. Audience, group and competence are Plani27's reading.
- `sherbimet.csv`, state: lists published by ISSH, Tatimet, AKPA, FSDKSH and DPSHTRR, as found; they are not complete (KLSH counted 81
  for ISSH). e-Albania and the ministries' sites refuse automated requests, so ministry services are `kontrolluar = jo`.
- The two lists are not comparable in number: Tirana's counts counter services and each phase of an application, KLSH's counts only
  services on e-Albania. KLSH does not say whether its 79 local services are counted once for all bashki.
