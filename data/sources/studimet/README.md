# Studimet: studies and reports on the bashki

For [/studimet/](../../../src/pages/studimet.astro), read by [src/data/politikat/studimet.ts](../../../src/data/politikat/studimet.ts).

`studimet.csv`: one row per document, by hand.

- `burimi`: who wrote it. `agjenci`: a development agency or bank, about its own programme or sector. `nderkombetar`: an international
  organisation's assessment of the country. `vendas`: an Albanian institution, a bashki or a local organisation, also when a donor paid.
- `institucioni`: the institution behind it, for the filter: one spelling each, the main one first, separated by `;`. A contractor's report counts
  for the agency that ordered it; a bashki's own plan is `Bashkitë`. `hartuesi` keeps the exact author.
- `bashkite`: the bashki it names, separated by `;`. Empty: the whole country.
- `prioritetet`: what the document finds or puts first. Empty when we have not read it: never fill it from a search summary.
- `i_lexuar`: `po`, `pjesërisht`, or `jo` when only the link was found.
- `viti`: the year of the document. Empty when it is not known; for an audit, the audited years are in the title.

A KLSH audit keeps the id of its case in `data/sources/dosja/dosje-vendore.csv`, and its text comes from there. Audits known only from the press are left out.

Which of our policies a document supports, and why, is in `scripts/local_elections/countries/albania/evidence.csv`: `studim` + id, or
`dosje` + id for a case (with `institucioni` when somebody reported it). `si` says what the report does: `kerkon` (proposes the policy or
puts it among its priorities) or `mbeshtet` (finds the problem it answers, or tried it). `bashkite` stays empty only for a document on
the whole country. How much each counts depends on who wrote it: `burimet.csv` in the same folder, where every `institucioni` needs a type. A wrong field, bashki, id or policy stops the build.

The sites of the ministries (financa, shendetesia, infrastruktura, bujqesia, arsimi) and konsultimipublik.gov.al answer a script with an empty
block page, and instat.gov.al times out: their rows are `jo` until someone reads them in a browser. Several ministry documents are also on
qeverisjavendore.gov.al, which can be downloaded.

Retrieved 2026-12-27. Council of Europe, OECD, UNECE and some UNDP pages refuse automated downloads: open them in a browser to read them.
