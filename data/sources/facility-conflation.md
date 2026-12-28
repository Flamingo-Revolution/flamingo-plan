# Comparing official facility data with OpenStreetMap

## Layer model

Keep the source evidence, the reconciled service inventory, the access index and the quality index as separate layers.
Each later layer is computed from the layer before it; a source value is never silently overwritten or counted twice.

| Layer | Contents | Role |
| --- | --- | --- |
| 0 · Sources | Immutable OSM extract, ASIG feature layers, INSTAT tables, dates, licenses and field definitions | Evidence, each source kept in its original form |
| 1 · City statistics | INSTAT measures keyed by statistical area, measure, period and unit | City-level context and aggregate checks; no facility coordinates |
| 2 · Canonical services | One reviewed service record per real service, with OSM/ASIG IDs and provenance | Deduplicated inputs to access; unmatched records remain visible for review |
| 3 · Access | Canonical active services joined to weighted residential buildings by pillar and distance | Share of homes within the pillar's walking-distance threshold |
| 4 · Quality | Field-checked quality ratings for reachable canonical services | Separate service-quality score and share of homes reaching a rated service |

The goal is to improve OSM-based coverage using official evidence, not to make either source the unquestioned master.

## What each source can establish

- **OSM** supplies the current mapped facilities, geometry, names, tags and OSM object IDs. Its coverage and update
  history vary by place and facility type.
- **ASIG** lists national geospatial layers for public institutions, health institutions, educational services and
  local health care units. When the original prepared dataset is available, use its feature geometry and attributes as
  candidate records. Keep its original layer names and provider identifiers.
- **INSTAT** supplies statistical checks. The current education extract has enrollment and class/teacher indicators
  for 61 municipalities; health extracts have prefecture-level health-centre, workforce, hospital and bed totals,
  plus national indicators for 2025. None of these tables identifies a facility or gives it coordinates. They cannot
  create, match or remove individual OSM features.

## Build the per-city statistics layer

Treat statistics as measures, not places. Store one row per indicator and statistical area, with the original area name,
the matched municipality slug, reference period, numeric value, unit, source table, retrieval date and any qualification
about the geography. Resolve names against the project's 61 city slugs and require one-to-one matches. Keep prefecture
rows at prefecture level; never copy them into a municipality or divide them among cities. Preserve the published value
as-is and record any conversion (such as decimal separators or thousands) explicitly.

For a city summary, select only rows whose area is that municipality and report each metric with its period and unit.
Use those values to compare broad scale or spot a large discrepancy between sources. Do not sum municipality and
prefecture totals together. Do not infer the number or location of schools, hospitals or clinics from enrollment,
staffing, visits, beds or other aggregate values. The current INSTAT education table is municipality-level; the
healthcare tables currently collected are prefecture-level or national-level, so they cannot support health statistics
for each municipality yet.

## Prepare a comparable facility inventory

1. Keep each downloaded provider archive immutable under `data/sources/<provider>/raw/`. Save the catalogue URL,
   retrieval date, release/reference date, licence, coordinate reference system (CRS), layer names and field
   definitions beside it. Do not mix provider originals with normalized or reviewed files.
2. Transform ASIG geometries to WGS 84 longitude/latitude for comparison with the OSM extract. Preserve the original
   geometry and CRS in the raw copy. Record whether each feature is a point, line or area; an area's centroid is only
   a search aid, not its service entrance.
3. Assign the municipality and administrative unit with the same boundary snapshot used for the OSM run. Keep a
   facility near a boundary eligible to serve homes on either side; municipality membership is for reporting, not a
   cutoff on walking access.
4. Map provider categories to the seven OSM analysis pillars in `src/data/treguesit/pillars.ts`. Retain the source category as
   well. Do not infer a service type from a name alone. Exclude public-office categories that do not represent a
   service in those pillars. A site may provide more than one service (for example, kindergarten and school);
   represent each evidenced service separately.
5. Normalize names only for candidate search: lowercase, trim punctuation and whitespace, and compare Albanian
   diacritics both as written and in a folded form. Keep the original text for review and display.

## Match candidates; do not merge on proximity alone

For every ASIG feature, search all of Albania's OSM services for candidates of a compatible service type. Match
nationally before assigning the canonical service to a city, so a service near a municipal boundary is not missed. Rank
evidence in this order:

1. Same official identifier already recorded in OSM (`ref` or a documented provider-specific ID).
2. Compatible category, matching normalized name, and coincident or near-coincident geometry.
3. Compatible category and close geometry with supporting address, operator or locality evidence.
4. Distance alone. This is only a possible duplicate and always needs human review; neighbouring schools or clinics can
   be distinct facilities.

Use the following deterministic score to rank candidates after category compatibility is established:

| Evidence | Points |
| --- | ---: |
| Same unique official identifier | 100, decisive if the categories are compatible |
| Service type | 0–30 (same type 30; compatible broader type 15; incompatible 0 and block the pair) |
| Name | 0–30 (normalized exact 30; 3-gram Sørensen–Dice similarity ≥0.90 gets 20, 0.75–0.89 gets 10; otherwise 0) |
| Geometry | 0–25 (overlap or ≤30 m 25; ≤75 m 18; ≤150 m 8; farther 0) |
| Address/locality | 0–10 (same normalized address 10; same locality only 5; otherwise 0) |
| Operator | 0–5 (same normalized operator 5) |

For point-to-point records, generate candidates within 150 m. For provider polygons, compare OSM points to the polygon
itself and generate candidates within 250 m of its boundary; do not use only the centroid of a large campus. These are
search limits, not merge rules. A distance-only pair can never be accepted automatically. Lock unique official-ID
matches first. For the remaining records, construct a bipartite graph of compatible candidate pairs with scores of at
least 50 and choose the
maximum-total-score one-to-one assignment per provider and service type. Break score ties by provider ID and then OSM
ID, both in lexical order. This prevents two neighbouring facilities from collapsing into one OSM record. A provider
record that covers several distinct services may match separately by service type. Keep category aliases in a reviewed
mapping table; do not make fuzzy category guesses.

Scores of 75–100 are high-priority match candidates; 50–74 need review; below 50 are treated as unmatched for the
candidate report. **Every pair still requires human confirmation.** Store all candidates and the chosen decision in
`data/sources/conflation-review-template.csv`; keep one provider record per row. Preserve original names, IDs and
geometry in addition to normalized search fields.

Use these decisions:

- **matched**: both records describe the same service. Keep the OSM feature as the counted feature; record the ASIG
  identifier as cross-reference evidence where possible. Do not count the pair twice.
- **add**: the ASIG record describes an additional facility/service, and its location and current operation have been
  checked. Add it through a reviewed `ServiceEdit` with a pillar, coordinates, name and ASIG source citation. The
  current data model carries those fields and the source on the `Shërbimet` row.
- **OSM-only**: keep it in OSM. ASIG may omit private, newly opened, non-covered or differently classified services;
  an unmatched OSM record is not proof that the service is wrong.
- **needs-check / reject**: leave it out of the index until resolved. Record the evidence and reason; reject only when
  the source feature is demonstrably stale, out of scope, duplicated or misplaced.

Never delete or reclassify an OSM feature merely because ASIG has no corresponding record. Never treat a listing as
proof that a facility currently operates. Where existence or operation matters, confirm with a current official source,
recent imagery/field observation, or a dated local report. Preserve contradictions for review instead of choosing a
source silently.

## Assign canonical services to cities

After matching, retain one canonical record for a matched OSM/ASIG pair, with both IDs and both source dates. Keep the
OSM geometry and tags as the current mapped representation unless the review identifies a specific correction. For
an accepted ASIG-only service, use a verified entrance/location point; if ASIG supplies only an area, determine an
entrance or representative access point before using it. Do not let a large campus polygon expand a service's walking
catchment. Assign each canonical service to the city containing its service point using the same boundary snapshot as
the OSM run. Keep its assigned city distinct from the homes it serves: the access calculation may count it for nearby
homes across city boundaries.

Per-city facility totals count each canonical service once at its assigned location and by pillar. Report matched,
OSM-only, accepted ASIG-only, pending and rejected counts separately. These source-coverage counts explain the data;
they do not alter the access or quality score by themselves.

## Use INSTAT as an aggregate check

Compare counts only when the geography, year, ownership and definition align. For example, INSTAT's 2023 hospital
totals are prefecture-level, while the 2025 national hospital total has its own reference year and public/private
breakdown. Neither is directly comparable to the OSM health pillar, which also includes pharmacies, doctors and
clinics. The education enrollment table can indicate scale and distribution, but it does not say how many buildings
exist. Record any comparison as a coverage diagnostic, never as coordinates or a replacement service count.

## Calculate access and service quality

For city `c`, pillar `p` and each residential building `b`, retain the existing building weight `w_b` and pillar
distance `r_p` from `src/data/treguesit/pillars.ts`. Set `reached(b,p)` to 1 if at least one active canonical service of that
pillar is within the threshold, including a service just across a city boundary, and 0 otherwise:

```text
access(c,p) = 100 × sum(w_b × reached(b,p)) / sum(w_b)
index(c)    = sum(weight_p × access(c,p)) / sum(weight_p)
```

An OSM/ASIG match counts once. An accepted official-only service may count after its type, location and operation are
reviewed. A pending candidate does not count. A closed or non-existent facility is excluded through the existing
service correction state. Keep source confidence and coverage counts visible as diagnostics; do not multiply them into
access as if uncertain coverage were a measured service condition.

Quality stays a separate calculation. Only a dated, attributable field assessment supplies a facility quality value;
ASIG membership, INSTAT enrollment, staff, visit or bed totals do not rate a service. For each building, take the best
quality among reachable rated services of the pillar. Average that value across only the residential weight that
reaches a rated service; separately report the share of all residential weight that reaches one. If no building reaches
a rated service, leave quality null. This preserves the existing distinction between availability, quality and how
much of the city has a quality assessment.

## Publish and refresh

Keep raw sources, candidate matches, review decisions and accepted `ServiceEdit` rows separate. Only reviewed additions
and corrections enter the service corrections layer; accepted corrections then follow the existing build process in
`scripts/local_elections/osm.py`. Re-run the comparison when either source snapshot changes, and report unmatched counts by
provider category and municipality along with the source dates. Keep the OSM attribution and licence, and each other
provider's attribution and reuse terms attached to its own data.

**Current state:** the INSTAT extracts are in `data/sources/instat/`. ASIG's national facilities catalogue is known,
but its download currently requires a registered geoportal session; no ASIG layer has been compared or merged yet.
