# Dosja: the cases of Flamingo Dossier

For [/problemet/](../../../src/pages/problemet.astro) and its map, read by [src/data/problemet/dosja.ts](../../../src/data/problemet/dosja.ts).

`dosje.csv` (one row per case) and `lidhje.csv` (the people, institutions and places of each case) are exact copies from the
flamingo-dossier repository, at commit 03e4e9b. Columns are explained in its `scripts/sheets/README.md`. Data from Flamingo Dossier by
Flamingo Revolution, CC BY 4.0.

Do not edit them here: correct them in flamingo-dossier, then copy again:

    cp ../flamingo-dossier/data/{dosje,lidhje}.csv data/sources/dosja/

- Rows of the category `source-claim` (slogans of posters, not verified) are left out of the site.
- `shenime_editoriale` is for editors and is not shown.
- A new place name must be added to `bashkiaOf` in `src/data/problemet/dosja.ts`, or the build stops.

## dosje-vendore.csv: the local cases

Collected for this site in December 2026, and edited here. One row per case: `id, bashkia, titull, kategori, statusi, viti_fillimit,
periudha, permbledhje, pershkrim, kosto_tekst, burimet`.

- `bashkia`: slug of the old bashki (61); the site places it on the new map.
- `titull`: short, because the map pop-up lists the titles.
- `kategori` as in `dosje.csv`; `statusi`: `convicted`, `investigation` (also cases in court), `no-process` (the
  source names none), or `audit` for a finding of
  KLSH, which is not a court decision.
- Health care is `life-safety-state`, mostly with `no-process`; a hospital case in court or a KLSH finding has its own status, and still does not count among the cases of the bashki. Hospitals and doctors are the state's, the buildings of the health centres the bashki's: only cases on
  village and family doctors are tied to `pike-shendetesore` in `evidence.csv`; a hospital without doctors, with a bad building or broken equipment is tied to `kushtet-ne-spital`; a hospital's text says that it is not the bashki's.
- `burimet`: one per line, `Title | https://…`. A row without a source stops the build.
- Sources used: KLSH reports, the Ombudsman, ATSH, BIRN (reporter.al), Citizens.al, Top Channel, Euronews Albania, for the floods also RTSH, Shqiptarja.com, Albeu, Vizion Plus, Porta Vendore, Telegrafi and ACQJ (Bold News), Lapsi.al (for a
  report of the Institute of Public Health), for health care also INA Media, Faktoje, Publik Media, BalkanWeb, Star Plus TV, Albanian Insider Agency, Jugu Lajm, Zhurnal, Bulqizaime.al and the vacancy portal of the Ministry of Health, and other news of prosecutors, courts and residents. What
  residents or a company say is written as their claim.
- Only facts read in the source. People are named only for the public office they held. Someone acquitted, or only questioned or
  reported, is not listed: the mayors of Devoll and Roskovec were acquitted.
- Verdicts change on appeal: check a row again before using it in print.

## arkitektura.csv: the architecture projects

Written by `arkitektura.py` from `data/art/` of flamingo-dossier (its Art Crime edition); do not edit it by hand. Shown on
[/problemet/arkitektura/](../../../src/pages/problemet/arkitektura.astro).

- Only the 72 projects the dossier shows itself. The other 315 are marked `hide_until_verified` there and must stay out of `data/`,
  which is public.
- A working inventory from a book of project lists (AlbanianFilesTranscripted.pdf; `faqja_pdf` is its page), not yet checked by hand.
  Being listed is no evidence of a crime or a breach, so the site keeps it apart from the cases and calls it Arkitektura.
- Left out: the engineers column (mostly page numbers from the scan) and the "political context" link the dossier adds to every project.
