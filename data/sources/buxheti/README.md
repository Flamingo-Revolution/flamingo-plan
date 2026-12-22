# Buxheti vjetor dhe Programi Buxhetor Afatmesëm (PBA)

`buxheti.csv` links municipalities to their own published budget documents: the annual budget
(Buxheti 2026), the medium-term budget programme (PBA 2026–2028) and, where already published, the
2027–2029 drafts.

- **Source:** each municipality's website. Files were found through the WordPress media listing
  (`/wp-json/wp/v2/media?search=…`) where the site allowed it, and through web search otherwise.
- **Retrieved:** 2026-12-15; Tiranë added 2026-12-22
- **Coverage:** 33 of 61 municipalities. The rest had no findable 2026 budget or PBA document; several sites
  were unreachable or behind the shared government firewall, which blocks automated requests.
- **Licence:** public government documents; no licence stated.

## Columns

| column | meaning |
| --- | --- |
| `slug` | city slug used in `public/data/cities/` |
| `bashkia` | municipality name |
| `cycle` | `2026-2028` (current budget year) or `2027-2029` (the cycle being prepared in late 2026) |
| `label` | link text shown on the city page |
| `status` | `perfundimtar` (final phase, council decision, or Faza 3 tables) or `projekt` (draft, Faza 1–2, consultation) |
| `url` | the file on the municipality's site |
| `note` | what the file is, checked by opening it |

## Services, staff and rating (`build.py`)

```
python3 data/sources/buxheti/fetch.py   # downloads the documents once into .cache/buxheti/<slug>/ (gitignored)
python3 data/sources/buxheti/build.py   # reads them with pdftotext -layout
```

`fetch.py` skips any file already in the cache and does not cache error pages, so rerunning it only retries what
failed. `build.py` reads two of the Ministry of Finance's standard tables, which use one list of 38 local functions
(5-digit codes) in every bashki:

- **PBA4** (spending by function) → `shpenzime_2026_mije_lek`, the 2026 plan in thousand lek
- **BV5** (staff) → `punonjes_2026` by function, and `stafi.csv` by spending unit (the bashki itself, its
  enterprises, kindergartens, centres), with permanent and contract staff

It writes:

| file | one row per |
| --- | --- |
| `sherbimet.csv` | bashki × function: offered or not, spending, staff, per resident (census 2023), rating, notes |
| `stafi.csv` | bashki × spending unit |
| `lexuar.csv` | document: what could be read from it |

**Rating** (`vleresimi_*`): the bashki's lek per resident, or staff per 1,000 residents, against the median of the
bashki that report that function with a value above zero: `mungon` (0), `shumë e ulët` (< ½), `e ulët` (< 0.8),
`mesatare`, `e lartë` (> 1.25). Left empty for debt, reserve and contingency funds, and for functions fewer than
5 bashki report. It compares levels; it does not judge quality.

**When figures clash** (staff by function vs the document's own total; Elbasan, Përmet) the function figures are
kept as they are and the gap is written in `shenime`. Spending from a draft (Delvinë, Konispol: Faza 1) is noted
the same way. Where a bashki has no tables but its narrative report (relacion) lists programmes by function code
(Divjakë, Prrenjas), those are listed as offered, with no figures.

**Tiranë** does not publish the standard tables; it publishes its own summaries ("pasqyra"), found under
tirana.al → Buxheti → Planifikimi i Buxhetit → 2025. Two are read:

- **Pasqyra 3.1** (spending summary): 2026 spending per function, summed from its item rows. The rows give
  39,503 million lekë against the document's TOTAL of 39,209 million (+0.75%); the row sums are kept and the gap
  noted. One row codes waste as `5100`; it is read as `05100`.
- **Pasqyra 2** (staff): 28 units (6,987) and the staff paid from sector transfers (2,180: fire service,
  kindergarten teachers and support staff, school helpers, dormitories, sports clubs), 9,167 in all. The second
  table is headed "Parashikimi 2025" inside the 2026 document; it is taken as 2026 and noted. Staff by function is
  a proxy: the 9,167 spread over the functions in proportion to their wages (art. 600). Checked against the units
  it lines up (police 632 vs 600, fire 224 vs 195, kindergartens 2,175 vs 2,333).

**Coverage, 2026-12-22**: spending for 9 bashki (Delvinë, Dropull, Durrës, Elbasan, Kamëz, Konispol, Lezhë,
Roskovec, Tiranë), staff for 9 (Berat, Bulqizë, Elbasan, Kamëz, Lezhë, Mirditë, Patos, Përmet, Tiranë). The rest are
scans with no text layer (OCR is not set up here), documents without these tables, or downloads refused (Krujë:
certificate; Peqin: 406; Vau i Dejës: 509). Bulqizë's PBA4 has a bad OCR layer and is not used. The budgets give
headcounts, not names.

## State transfers 2026 (`transfertat.csv`)

The unconditional transfer (transferta e pakushtëzuar) from the state budget to each bashki in 2026, in thousand
lek, on the **old 61-bashki map**: the general part, each sectoral part and the total.

- **Source:** Ligji nr. 87/2025 "Për buxhetin e vitit 2026", Tab. 3 "Transferta e pakushtëzuar për bashkitë për
  vitin 2026" (p. 35–37 of the copy at spak.gov.al; financa.gov.al refuses automated requests to its pages, though
  its `wp-content/uploads` files download). The Word copy of the law on financa.gov.al leaves the tables out.
- **Retrieved:** 2026-12-22
- **Coverage:** all 61. Total 46,160,109.
- **Columns:** `pergjithshme` (general part, by formula), then the sectoral parts: `konviktet` (school dormitories),
  `parashkollor_mesimor` (kindergarten teachers), `parashkollor_mbeshtetes` (kindergarten support staff),
  `parauniversitar_mbeshtetes` (school support staff), `zjarri` (fire service), `sociale` (social care),
  `pyjet` (forests), `rruget` (rural roads), `ujitja` (irrigation and drainage), `pagat` (wage rise), `mbetjet`
  (urban waste transport), and `totali`.
- The parts of a row differ from its total by up to 2 thousand lek, and the column sums from the printed totals by
  up to 3: rounding in the source. The figures are kept as printed.
- The same totals appear in Qëndresa Qytetare, *Republika e Drejtorëve* (September 2026), Tabela 2, for the 46
  smallest bashki; the report calls them "the 46 bashki of the country", but they are 46 of the old 61.

## Notes

- Each file was downloaded and its first pages read on the retrieval date, except Peqin, whose server refused
  the download; that link comes from the search index.
- Many files are scans without a text layer. Their content was checked by looking at the first page.
- Formats differ between municipalities: some publish the Ministry of Finance's standard tables
  ("Tabelat e PBA … Faza 3 (Finale)", "Tabelat e Buxhetit Vjetor … BV1"), others a narrative relacion,
  others only the council decision.
- Shkodër's overview has "PBA 2027–2028" on its cover; the file name and contents cover 2026–2028.
- Vlorë's 2026 budget amendment (linked from search) returned 404 and was left out. Tiranë approved its 2026
  budget on 18.12.2025 (VKB nr. 100); its documents were found on 2026-12-22 (see above).
- The 9 October 2026 territorial reform merges 15 municipalities; these documents predate it.
