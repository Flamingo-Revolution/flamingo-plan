/**
 * /<city>/profili.xlsx: the profile of a bashki of the new map as one Excel file, from the same data as its page. The sheets and columns,
 * and the reader that turns a changed file into materials, are in src/materials/profili.ts. Nothing is chosen or scored here.
 */
import ExcelJS from 'exceljs';
import printedJson from '../../../data/generated/adapt/materials.json' with { type: 'json' };
import { cityData, newMapCities } from '../../data/bashkite/cities.ts';
import { rows as profileRows, columns as profileColumns } from '../../data/bashkite/matrica.ts';
import { indicatorsOf, policyCard, programmeOf, scoresOf, type Policy } from '../../data/politikat/pershtatja.ts';
import { figures, needs, otherRules, policyRows } from '../../data/politikat/rregullat.ts';
import { studies } from '../../data/politikat/studimet.ts';
import { cases, caseStatuses, statusOrder } from '../../data/problemet/dosja.ts';
import { pillarKeys, pillars } from '../../data/treguesit/pillars.ts';
import { scandalsOf, stageLabels, summaryOf } from '../../editorial/index.ts';
import { factsOf } from '../../materials/facts.ts';
import { defaultTexts, printedBody, siteUrl, type PrintedPolicy, textFields, type TextField, type TextKey } from '../../materials/kit.ts';
import { catalogue, groups, kindOf, sizeOf } from '../../materials/materials.ts';
import { licences } from '../../licencat.ts';
import { derived, FORMAT, settingRows, sheets, shorten, type Column, type SheetName, type SheetSpec } from '../../materials/profili.ts';

interface Formula { formula: string; result: string }
type Row = Record<string, string | number | Formula | null | undefined>;
/** Rows of Selection with formulas and lists ready, and rows of the data sheets they look in: room for what a team adds. */
const ROOM = 20, REACH = 500;
/** The column of a sheet as an absolute range, e.g. Policies!$A$2:$A$500. */
const letter = (sheet: SheetName, key: string) => String.fromCharCode(65 + (sheets[sheet].cols as readonly Column[]).findIndex(([k]) => k === key));
const range = (sheet: SheetName, key: string) => `${sheet}!$${letter(sheet, key)}$2:$${letter(sheet, key)}$${REACH}`;
/** The words of the id in `key` of row `i` of Selection, so that whoever picks ids sees what they are. */
const lookup = (i: number, key: string, sheet: SheetName, words: string, result = ''): Formula => {
  const id = `$${letter('Selection', key)}${i + 2}`;
  return { formula: `IF(${id}="","",IFERROR(INDEX(${range(sheet, words)},MATCH(${id},${range(sheet, 'id')},0)),"id nuk gjendet"))`, result };
};
const printed = printedJson as Record<string, { lacks: { value: string; text: string; source: string; indicator: string; policy: string }[]; policies: (PrintedPolicy & { id: string })[] }>;
const kinds: Record<Policy['why'], string> = { 'e-vecante': 'larg synimit', dokument: 'e dokumentuar këtu', lloji: 'për llojin e bashkisë', 'e-perbashket': 'sipas pikëve' };
const roles: Record<string, string> = { profili: 'përparësi', kusht: 'kusht', lloji: 'vetëm për lloje', sqaron: 'sqaron', 'pa-te-dhena': 'pa të dhëna', zgjedhje: 'zgjedhje politike' };

function rowsOf(slug: string): Record<SheetName, Row[]> {
  const { city, units } = cityData(slug), out = printed[slug], programme = programmeOf(slug)!, scores = scoresOf(slug).filter((s) => !s.done);
  const own = profileRows.find((r) => r.city.slug === slug)!.has;
  const City: [string, string | number | undefined, string][] = [
    ['formati', FORMAT, 'Mos e ndrysho: programi e njeh skedarin nga ky rresht.'],
    ['slug', slug, 'Mos e ndrysho: lidh skedarin me bashkinë.'],
    ['emri', city.name, 'Si del te materialet.'],
    ['qarku', city.county, ''],
    ['popullsia', city.population?.value, city.population?.source ?? ''],
    ['siperfaqja_km2', city.areaKm2, ''], ['njesi', city.units, 'Njësi administrative'], ['banesa', city.homes, 'Ndërtesa banimi, OpenStreetMap'],
    ['indeksi', Math.round(city.index), 'Aksesi mesatar në gjashtë shërbime, 0–100'], ['vendi', city.rank, `Vendi sipas indeksit, nga ${city.rankOf ?? 61}`],
    ['lloji', profileColumns.filter((c) => own.has(c.key)).map((c) => c.label).join('; '), 'Profilet e bashkisë'],
    ['permbledhje', summaryOf(cityData(slug)), 'Hyrja e faqes'],
    ['faqja', siteUrl(`${slug}/`), ''], ['krijuar', new Date().toISOString().slice(0, 10), 'Kur u nxorën të dhënat'],
  ];

  const short = new Map(out.policies.map((p) => [p.id, printedBody(p)]));
  const chosen = new Map(programme.policies.map((p) => [p.id, p]));
  const Policies = scores.map((s): Row => {
    const card = policyCard(s.id), p = chosen.get(s.id), points = Object.fromEntries(s.parts.map((x) => [x.key, x.points]));
    const why = p ? [...p.needs.map((n) => `${n.name}${n.reason && `: ${n.reason}`}`), p.reason, p.needs.length ? '' : p.evidence[0]?.say].filter(Boolean).join('. ') : s.needs.map((n) => n.name).join('; ');
    return {
      id: s.id, titulli: card.title, teksti_i_shkurter: short.get(s.id) ?? shorten(card.body), pershkrimi: card.body, fusha: s.theme.label, pse_ketu: why,
      synimi: p?.goals.map((g) => `${g.goal}: ${g.now} → ${g.target}`).join('; '), ku_fillohet: p?.where.map((w) => w.name).join('; '), kosto: card.cost,
      grupi: p ? kinds[p.why] : s.place === 'berthame' ? 'bërthamë' : '',
      pike: s.total, pike_profili: points.profile, pike_treguesit: points.indicators, pike_problemet: points.problems, pike_raportet: points.reports, pike_votat: points.votes,
    };
  });

  const groupsHere = indicatorsOf(slug), byName = new Map(groupsHere.flatMap((g) => g.rows).map((r) => [r.name, r]));
  const here = cases.filter((c) => c.cities.some((x) => x.slug === slug)).sort((a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status));
  const told = new Set(out.lacks.map((l) => l.indicator));
  const others = programme.policies.flatMap((p) => p.needs.flatMap((n) => n.figures.slice(0, 1).map((f) => ({ p, n, f, i: byName.get(f.name) })))).filter(({ i }) => i && !told.has(i.id) && told.add(i.id));
  const Problems: Row[] = [
    ...out.lacks.map((l) => ({ id: `shifer:${l.indicator}`, lloji: 'shifër', shifra: l.value, teksti: l.text, politika: l.policy, burimi: l.source, treguesi: l.indicator })),
    ...others.map(({ p, n, f, i }) => ({ id: `nevoje:${i!.id}`, lloji: 'nevojë', shifra: '', teksti: `${n.name}. ${f.name}: ${f.now}, mesi i bashkive ${f.median}`, politika: p.id, burimi: f.source, treguesi: i!.id })),
    ...here.map((c) => ({ id: `rast:${c.id}`, lloji: 'rast', shifra: '', teksti: c.title, politika: scores.find((s) => s.parts.some((x) => x.key === 'problems' && x.links.some((l) => l.label === c.title)))?.id, burimi: c.sources.map((s) => s.label).join('; '), gjendja: caseStatuses[c.status].label, hollesi: c.summary, url: c.sources[0].url })),
    ...scandalsOf(slug).map((s, i) => ({ id: `skandal:${s.date}-${i + 1}`, lloji: 'skandal', shifra: '', teksti: s.title, burimi: s.sources.map((x) => x.label).join('; '), gjendja: `${stageLabels[s.stage]}${s.status === 'draft' ? ', draft' : ''}`, hollesi: s.summary, url: s.sources[0].url })),
  ];

  const at = (id: string) => figures.get(id)?.get(slug), round = (n?: number) => (n === undefined ? undefined : Number(n.toFixed(2)));
  const Indicators = groupsHere.flatMap((g) => g.rows.map((r): Row => ({ id: r.id, treguesi: r.name, vlera: at(r.id)!.value, vlera_jone: at(r.id)!.value, njesia: r.unit, mesi: r.median, nevoje_e_forte: r.strong ? 'po' : '', fusha: g.label, burimi: r.source, shenim: r.regional ? 'Shifër e qarkut' : '' })));
  const inProgramme = new Set([...programme.policies, ...programme.core].map((p) => p.id));
  const Reports = studies.filter((s) => s.cities.includes(slug) || (!s.cities.length && s.policies.some((p) => inProgramme.has(p.id))))
    .sort((a, b) => Number(b.cities.length > 0) - Number(a.cities.length > 0))
    .map((s): Row => ({ id: s.id, titulli: s.title, viti: s.year, institucioni: s.institutions.join('; '), per: s.cities.length ? 'këtë bashki' : 'gjithë vendin', cfare_thote: s.says, politikat: s.policies.map((p) => p.id).join('; '), pse: s.policies.flatMap((p) => p.why).join('\n'), e_lexuar: s.read, url: s.url }));
  const byTitle = new Map(policyRows.map((p) => [p.title, p.id]));
  const Rules: Row[] = [
    ...needs.flatMap((n) => n.policies.flatMap((p): Row[] => (n.figures.length
      ? n.figures.map((f) => ({ politika: p.id, titulli: p.title, lloji: 'nevojë', nevoja: n.name, treguesi: f.indicator.id, nga: round(f.none.value), plote: round(f.full.value), vlera_ketu: at(f.indicator.id)?.value, shkalla_ketu: round(at(f.indicator.id)?.degree ?? undefined), pse: p.why }))
      : [{ politika: p.id, titulli: p.title, lloji: 'nevojë', nevoja: n.name, pse: `Pa shifër: ${n.missing ?? ''}` }]))),
    ...otherRules.map((r) => ({ politika: byTitle.get(r.policy), titulli: r.policy, lloji: roles[r.role], nevoja: r.kinds?.join('; '), treguesi: r.indicator?.id, nga: round(r.none?.value), plote: round(r.full?.value), vlera_ketu: r.indicator && at(r.indicator.id)?.value, pse: r.why })),
  ].sort((a, b) => String(a.titulli).localeCompare(String(b.titulli), 'sq'));

  const texts = defaultTexts(factsOf(slug)), field = (k: TextKey): TextField => textFields[k];
  // One row per policy of the programme, in the order of the materials, with the problem it answers; the ZIP's materials beside them.
  const drawn = catalogue.filter((m) => ['design', 'text'].includes(kindOf(m))), zipped = drawn.filter((m) => !groups[m.group].extra);
  const Selection = Array.from({ length: Math.max(ROOM, drawn.length) }, (_, i): Row => {
    const p = out.policies[i], l = out.lacks.find((x) => x.policy === p?.id), m = zipped[i];
    return {
      renditja: p && i + 1, politika: p?.id, titulli_i_politikes: lookup(i, 'politika', 'Policies', 'titulli', p?.title), problemi: l && `shifer:${l.indicator}`,
      teksti_i_problemit: lookup(i, 'problemi', 'Problems', 'teksti', l?.text), materiali: m?.id, emri_i_materialit: lookup(i, 'materiali', 'Materials', 'emri', m?.name),
    };
  });
  return {
    Selection,
    City: City.map(([id, vlera, shpjegimi]) => ({ id, vlera, shpjegimi })),
    Settings: settingRows.map((s) => ({ id: s.id, vlera: s.standard, shpjegimi: s.about })),
    Policies, Problems, Indicators, Reports, Rules,
    Units: units.map((u) => ({ id: u.slug, emri: u.name, lloji: u.kind === 'urban' ? 'qytet' : 'fshat', banesa: u.homes, popullsia: u.population?.value, indeksi: Math.round(u.index), ...Object.fromEntries(pillarKeys.map((k) => [k, Math.round(u.access[k])])) })),
    Texts: (Object.keys(textFields) as TextKey[]).filter((k) => !derived.includes(k)).map((k) => ({ id: k, fusha: field(k).label, teksti: texts[k], udhezim: field(k).hint })),
    Materials: drawn.map((m) => ({ id: m.id, emri: m.name, madhesia: sizeOf(m), perdorimi: m.use })),
  };
}

/** Named, or the styled cells fall back to another font than the rest. */
const FONT = { name: 'Calibri', size: 11 };
const PINK = 'FFFFC9E3', GREY = 'FFE7E5DA';
/** Excel turns "62%", "18:00" or "3.100" into numbers and dates unless the column is text. */
const asText = ['shifra', 'teksti', 'teksti_i_shkurter', 'titulli'];
async function workbook(slug: string) {
  const name = cityData(slug).city.name, rows = rowsOf(slug), wb = Object.assign(new ExcelJS.Workbook(), { creator: 'Plani27' });
  const guide = wb.addWorksheet('Lexo', { views: [{ showGridLines: false }] });
  guide.columns = [{ width: 22 }, { width: 110 }];
  guide.addRows([
    [`${name}: profili i bashkisë`], [], ['Si punohet'],
    ['1. Zgjidh', 'Te Selection: cilat politika dalin, në ç’radhë, çfarë problemi zgjidh secila, dhe cilat materiale hyjnë në ZIP. Zgjidh id-të nga lista e çdo qelize; fshi numrin te "renditja" për ta hequr një rresht.'],
    ['2. Ndrysho', 'Fjalët dhe shifrat te fletët e tjera. Për diçka të re, shto një rresht me një id tëndin te Policies ose Problems, pastaj zgjidhe te Selection. Fletët rozë ndryshojnë materialet; fletët gri janë për të vendosur. Mos ndrysho emrat e fletëve dhe rreshtin e parë.'],
    ['3. Ruaje', 'Si .xlsx. Google Sheets: File → Download → Microsoft Excel.'],
    ['4. Hape', `${siteUrl('fushata/materiale/')} → Shkarko → Importo. Materialet bëhen me të dhënat e tua. Skedari lexohet në shfletuesin tënd dhe nuk dërgohet askund.`],
    [], ['Fletët'], ...(Object.entries(sheets) as [SheetName, SheetSpec][]).map(([n, s]) => [n, s.about]), [],
    ['Kujdes'], ['Burimet', 'Kush ndryshon një shifër ose një fjali, ndryshon edhe burimin dhe përgjigjet për të.'], ['Rastet', 'Hetimi ose akuza nuk është dënim. Mos i vendos te materialet pa lexuar burimin.'], ['Njerëzit', 'Pa emra, telefona ose adresa të banorëve.'],
    [], ['Licencat'], ...licences.filter((l) => l.inWorkbook).map((l) => [l.what, `${l.licence}. ${l.terms}`]),
  ]);
  guide.eachRow((r) => {
    const title = !r.getCell(2).value;
    r.alignment = { wrapText: !title, vertical: 'top' };
    if (title) r.font = { ...FONT, bold: true, size: r.number === 1 ? 16 : 12 }; else r.getCell(1).font = { ...FONT, bold: true };
  });
  for (const [sheet, spec] of Object.entries(sheets) as [SheetName, SheetSpec][]) {
    const color = { argb: spec.used ? PINK : GREY };
    const cols: readonly Column[] = sheet === 'Units' ? [...spec.cols, ...pillarKeys.map((k): Column => [k, 11, `${pillars[k].label}: % e banimit që e ka afër, në këmbë.`])] : spec.cols;
    const ws = wb.addWorksheet(sheet, { views: [{ state: 'frozen', ySplit: 1 }], properties: { tabColor: color } });
    ws.columns = cols.map(([key, width]) => ({ key, width, style: { alignment: { wrapText: true, vertical: 'top' as const }, ...(asText.includes(key) ? { numFmt: '@' } : {}) } }));
    cols.forEach(([key, , note], i) => {
      const c = ws.getCell(1, i + 1);
      c.value = key; c.font = { ...FONT, bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: color };
      if (note) c.note = note;
    });
    for (const r of rows[sheet]) ws.addRow(Object.fromEntries(cols.map(([k]) => [k, r[k] === '' ? null : r[k] ?? null])));
    if (sheet !== 'Selection') ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows[sheet].length + 1, column: cols.length } };
    const pick = (row: number, key: string, choices: string[]) => { ws.getCell(row, cols.findIndex(([k]) => k === key) + 1).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${choices.join(',')}"`] }; };
    if (sheet === 'Settings') settingRows.forEach((s, i) => { if (s.choices) pick(i + 2, 'vlera', s.choices); });
    if (sheet === 'Selection') {
      rows.Selection.forEach((_, i) => { for (const [key, from] of [['politika', 'Policies'], ['problemi', 'Problems'], ['materiali', 'Materials']] as const)
        ws.getCell(`${letter('Selection', key)}${i + 2}`).dataValidation = { type: 'list', allowBlank: true, formulae: [range(from, 'id')], showErrorMessage: true, errorTitle: 'id', error: `Zgjidh një id nga fleta ${from}.` }; });
      for (const key of ['titulli_i_politikes', 'teksti_i_problemit', 'emri_i_materialit']) ws.getColumn(letter('Selection', key)).font = { ...FONT, color: { argb: 'FF6B6A63' } };
      for (const [key] of cols) ws.getCell(`${letter('Selection', key)}1`).font = { ...FONT, bold: true };
    }
  }
  return wb.xlsx.writeBuffer();
}

export const getStaticPaths = () => newMapCities.map((c) => ({ params: { city: c.slug } }));
export const GET = async ({ params }: { params: { city: string } }) =>
  new Response(await workbook(params.city) as ArrayBuffer, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' } });
