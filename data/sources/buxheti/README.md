# Buxheti vjetor dhe Programi Buxhetor Afatmesëm (PBA)

`buxheti.csv` links municipalities to their own published budget documents: the annual budget
(Buxheti 2026), the medium-term budget programme (PBA 2026–2028) and, where already published, the
2027–2029 drafts.

- **Source:** each municipality's website. Files were found through the WordPress media listing
  (`/wp-json/wp/v2/media?search=…`) where the site allowed it, and through web search otherwise.
- **Retrieved:** 2026-12-15
- **Coverage:** 32 of 61 municipalities. The rest had no findable 2026 budget or PBA document; several sites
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

## Notes

- Each file was downloaded and its first pages read on the retrieval date, except Peqin, whose server refused
  the download; that link comes from the search index.
- Many files are scans without a text layer. Their content was checked by looking at the first page.
- Formats differ between municipalities: some publish the Ministry of Finance's standard tables
  ("Tabelat e PBA … Faza 3 (Finale)", "Tabelat e Buxhetit Vjetor … BV1"), others a narrative relacion,
  others only the council decision.
- Shkodër's overview has "PBA 2027–2028" on its cover; the file name and contents cover 2026–2028.
- Vlorë's 2026 budget amendment (linked from search) returned 404 and was left out. Tiranë approved its 2026
  budget on 18.12.2025, but the document was not found on tirana.al.
- The 9 October 2026 territorial reform merges 15 municipalities; these documents predate it.
