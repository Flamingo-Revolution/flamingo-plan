/**
 * Two Excel files per city, in data/qytetet/:
 *
 *   <slug>-standard.xlsx   everything we know, each row with an `id`: frameworks, services, measures, figures, problems, profiles;
 *                          and what follows from it: the programme and the texts of the materials. Written anew on every run:
 *                          nobody edits it.
 *   <slug>-ekipi.xlsx      what the team decides and adds. Few columns, and an `id` of the standard to say what a row is about;
 *                          a row without one is something new. Made once, empty, and never written again.
 *
 *   node scripts/workbook.ts tirane    reads our data and the team's file → the standard and <slug>-paketa.json, the texts for
 *                                      the editor (/fushata/materiale/ → Paketa → Hap një paketë). `--all`: 46 municipalities.
 *                                      `--dir=<folder>`: another folder, e.g. a synced one.
 *
 * Nothing is scored here. The measures, and the problems they answer, are those of /<city>/ and of the materials
 * (scripts/local_elections/adapt.py); only when the team sets a political direction are they those of directions.py.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { defaultTexts, textFields, type CityFacts, type TextKey } from '../src/materials/kit.ts';
import { parseCsv } from '../src/data/csv.ts';
import { groups } from '../src/data/politikat/profilet.ts';

type Value = string | number;
type Row = Record<string, Value>;
type Family = 'rezultatet' | 'masat' | 'problemet' | 'shifrat' | 'kornizat';
/** A tab: its columns as [key, width, note], and its rows. */
type Cols = [key: string, width: number, note?: string][];
interface Tab { name: string; about: string; family: Family; cols: Cols; rows: Row[] }

const root = new URL('..', import.meta.url).pathname;
/** `--dir=<folder>`: somewhere else than data/qytetet/, e.g. a synced folder. */
const outDir = process.argv.find((a) => a.startsWith('--dir='))?.slice(6).replace(/\/?$/, '/') ?? `${root}data/qytetet/`;
const text = (file: string) => readFileSync(root + file, 'utf8');
const json = (file: string) => JSON.parse(text(file));
const csv = (file: string): Record<string, string>[] => {
  const { columns, rows } = parseCsv(text(file));
  return rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i] ?? ''])));
};
const split = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);
const num = (s: string): Value => (s !== '' && Number.isFinite(Number(s)) ? Number(s) : s);
const comma = (s: Value) => String(s).replace('.', ',');
const group = <T>(rows: T[], key: (r: T) => string) => Map.groupBy(rows, key);

// Data ---------------------------------------------------------------------------------------------------------------
const spec = json('data/generated/analysis/spec.json');
const pillars = json('data/generated/analysis/pillars.json').pillars as Record<string, { label: string }>;
/** What the materials print by default (src/materials/facts.ts). */
const printed = json('data/generated/adapt/materials.json') as Record<string, Omit<CityFacts, 'slug' | 'name' | 'url' | 'reportUrl' | 'lacks' | 'policies'> & {
  lacks: { value: string; text: string; source: string; indicator: string; policy: string }[]; policies: { id: string; title: string; body: string }[] }>;
/** The programme of /<city>/, with the reasons. */
const adapted = json('data/generated/adapt/programmes.json') as Record<string, { core: { id: string }[]; policies: { id: string; needs: { figures: { indicator: string; value: number; target?: number }[] }[]; evidence: { say: string }[] }[] }>;
const cityFacts = json('data/generated/analysis/facts.json') as Record<string, { lacks: { value: string; text: string }[]; proposals: string[] }>;
const editorial = json('data/editorial/sheets.json') as Record<string, { scandals?: { title: string; date?: string; stage?: string; summary?: string; status?: string; sources?: { label: string; url: string }[] }[] }>;
const national = [...json('data/generated/analysis/merged.json').map((m: { city: object }) => m.city), ...json('data/generated/national.json').cities] as { slug: string; index: number; rank: number; rankOf?: number; county: string }[];
const layer = (f: string) => csv(`data/generated/layers/${f}.csv`);
const places = layer('places'), variables = new Map(layer('variables').map((v) => [v.id, v])), sources = new Map(layer('sources').map((s) => [s.id, s]));
const facts = group(layer('facts'), (r) => r.place);
const needs = group(csv('data/generated/directions/needs.csv'), (r) => r.place);
const picks = group(csv('data/generated/directions/programmes.csv'), (r) => r.place);
const smp = csv('data/sources/amvv/smp-2024.csv'), smpRole = new Map(csv('data/sources/amvv/perdorimi.csv').map((r) => [r.tregues, r]));
const budget = csv('data/sources/buxheti/sherbimet.csv');
const services = csv('data/sources/kompetencat/kompetencat.csv'), debates = csv('data/sources/kompetencat/debatet.csv');
const policies = csv('data/politikat.csv');
const ours = policies.filter((r) => r.lloji === 'plani27');
const camp = new Map(csv('data/sources/politikat/partite.csv').map((r) => [`${r.shteti}|${r.partia}`, split(r.krahu)]));

const directions = { flamingo: 'Pa drejtim', majtas: 'Majtas', gjelber: 'I gjelbër', qender: 'Në qendër', djathtas: 'Djathtas' } as const;
const directionKeys = Object.keys(directions) as (keyof typeof directions)[];
/** How many European lists of each direction propose one of our measures; a party in one race counts once (as directions.py). */
const lists = (id: string, d: string) => new Set(policies.filter((r) => r.lloji === 'evrope' && r.perdoret === 'po' && split(r.mbeshtet).includes(id)
  && camp.get(`${r.shteti}|${r.partia}`)?.includes(d)).map((r) => [r.qyteti, r.viti, r.partia].join('|'))).size;

const indicatorLabel = new Map([...[...variables.values()].map((v) => [v.id, v.label] as const), ...smp.map((r) => [`smp:${r.tregues}`, r.emri] as const)]);
const indicatorUnit = new Map([...[...variables.values()].map((v) => [v.id, v.unit] as const), ...smp.map((r) => [`smp:${r.tregues}`, r.njesia] as const)]);
const percent = (id: string) => ((indicatorUnit.get(id) ?? '').startsWith('%') ? '%' : '');

for (const g of groups) {
  for (const s of split(g.services)) if (!services.some((x) => x.id === s)) throw new Error(`Profili ${g.id}: shërbimi ${s} mungon te kompetencat.csv`);
  for (const i of [...split(g.needs), ...(g.count ?? [])]) if (i && !indicatorLabel.has(i)) throw new Error(`Profili ${g.id}: treguesi ${i} nuk njihet`);
}

const merged = json('data/generated/analysis/merged.json') as { city: { slug: string }; units: Unit[] }[];
interface Unit { slug: string; name: string; kind: string; homes: number; population?: { value: number }; access: Record<string, number> }
const voters = group(csv('data/sources/kqz/kryetaret-2023-njesi.csv'), (r) => r.njesia_id);
const toml = text('scripts/local_elections/countries/albania/directions.toml');
/** The European areas and red lines of directions.toml: two plain tables, so no TOML reader is needed. */
const europeanAreas = [...(toml.split('[european_areas]')[1] ?? '').split('\n[')[0].matchAll(/^"(.+?)" = \[(.*)\]/gm)].map((m) => [m[1], [...m[2].matchAll(/"(.+?)"/g)].map((x) => x[1])] as const);
const redLines = [...toml.matchAll(/^\[\[red_lines\]\]\ntitle = "(.+)"/gm)].map((m) => m[1]);
if (europeanAreas.length === 0 || redLines.length === 0) throw new Error('directions.toml: nuk u lexuan fushat evropiane ose vijat e kuqe');

// The team's file ----------------------------------------------------------------------------------------------------
/** One row of the team: `id` of the standard, or '' for something new. */
interface Entry { id: string; teksti: string; vendimi: string; renditja: number | null; vendi: string; lidhjet: string[]; burimi: string; shenime: string; vlera: Value; where: string }
const settings: [string, string][] = [
  ['drejtimi', `Një nga: ${directionKeys.join(', ')}. Bosh: flamingo (pa drejtim), politikat e faqes së bashkisë.`],
  ['subjekti', 'Subjekti zgjedhor, për rreshtin e detyrueshëm ligjor (Kodi Zgjedhor, neni 79).'],
  ['kandidati', 'Emri i kandidatit, kur të ketë.'],
];
const common: Cols = [['id', 34, 'Kopjoje nga skedari standard (fleta "Id"). Bosh: diçka e re.'], ['teksti', 60, 'Si duhet thënë. Për diçka të re është i detyrueshëm; për një id zëvendëson tekstin e standardit.'],
  ['vendimi', 10, 'po: në program ose në materiale. jo: jashtë. Bosh: sipas metodës.'], ['renditja', 10, '1, 2, 3… Tre të parat dalin në materiale. Një numër vlen si "po".'],
  ['vendi', 24, 'id e njësisë (fleta Njesite), ose lagjja me fjalë.'], ['lidhjet', 34, 'id të tjera të standardit, me ; midis tyre: shërbime, parime, korniza, profile.'], ['burimi', 34, 'Lidhja ose dokumenti.'], ['shenime', 40, 'Vetëm për ekipin.']];
const teamTabs: Record<string, { about: string; cols: Cols }> = {
  Problemet: { about: 'Zgjidh nga Mungesat, Skandalet dhe Debatet, ose shto raportime të reja (pa emra dhe pa telefona).', cols: common },
  Politikat: { about: 'Zgjidh, hiq ose riformulo masat, ose shto të reja.', cols: common },
  Shifrat: { about: 'Një shifër më e mirë se e jona. Me "vendi": shifra e asaj njësie.', cols: [common[0], ['vlera', 14, 'Vetëm numri.'], common[4], common[6], common[7]] },
  Profilet: { about: 'Kujt i flasim: mesazhi te "teksti", ku i gjejmë te "vendi".', cols: common },
  Tekstet: { about: 'Tekstet e materialeve: id nga fleta Materialet.', cols: [common[0], common[1], common[7]] },
};

const plain = (v: ExcelJS.CellValue): Value => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return v;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((t) => t.text).join('');
    if ('formula' in v || 'sharedFormula' in v) return plain((v as { result?: ExcelJS.CellValue }).result);
    return 'text' in v ? plain(v.text as ExcelJS.CellValue) : '';
  }
  return String(v).replace(/\r\n?/g, '\n').trim();
};

/** The tabs of the team's file as entries, and its settings. Problems of form are said with the tab and the row. */
async function readTeam(file: string, warn: (s: string) => void) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const rowsOf = (name: string, needed: string[]) => {
    const ws = wb.getWorksheet(name);
    if (!ws) { warn(`mungon fleta ${name}`); return []; }
    const head = (ws.getRow(1).values as ExcelJS.CellValue[]).map((v) => String(plain(v)).toLowerCase());
    for (const k of needed) if (!head.includes(k)) throw new Error(`${file}: fleta ${name} nuk ka kolonën "${k}"`);
    const out: (Row & { n: number })[] = [];
    ws.eachRow((r, n) => { if (n > 1) { const row = Object.fromEntries(head.flatMap((h, i) => (h ? [[h, plain(r.getCell(i).value)]] : []))); if (Object.values(row).some((v) => v !== '')) out.push({ ...row, n }); } });
    return out;
  };
  const set = new Map(rowsOf('Qyteti', ['id', 'vlera']).map((r) => [String(r.id), String(r.vlera)]));
  for (const k of set.keys()) if (!settings.some(([id]) => id === k)) warn(`Qyteti: "${k}" nuk njihet`);
  const entries = new Map<string, Entry[]>();
  for (const [name, t] of Object.entries(teamTabs)) entries.set(name, rowsOf(name, t.cols.map((c) => c[0]).filter((k) => k !== 'shenime' && k !== 'burimi')).map((r) => {
    const s = (k: string) => String(r[k] ?? ''), where = `${name}, rreshti ${r.n}`, vendimi = s('vendimi').toLowerCase();
    if (!['', 'po', 'jo'].includes(vendimi)) warn(`${where}: vendimi "${vendimi}" duhet të jetë po ose jo`);
    const order = s('renditja') === '' ? null : Number(r.renditja);
    if (order !== null && !Number.isFinite(order)) warn(`${where}: renditja "${s('renditja')}" nuk është numër`);
    return { id: s('id'), teksti: s('teksti'), vendimi, renditja: order !== null && Number.isFinite(order) ? order : null, vendi: s('vendi'), lidhjet: split(s('lidhjet')), burimi: s('burimi'), shenime: s('shenime'), vlera: r.vlera ?? '', where };
  }));
  return { set, entries };
}

// The standard -------------------------------------------------------------------------------------------------------
function build(slug: string, team: Awaited<ReturnType<typeof readTeam>>, warn: (s: string) => void) {
  const place = places.find((p) => p.id === slug), facts_ = cityFacts[slug];
  if (!place || !facts_) throw new Error(`Nuk ka bashki "${slug}" në hartën e re. Provo: ${Object.keys(cityFacts).join(', ')}`);
  const parts = place.parts ? place.parts.split(' ') : [slug];
  const people = new Map([...facts].map(([p, rows]) => [p, Number(rows.find((r) => r.variable === 'population.total')?.value ?? 0)]));
  const city = national.find((c) => c.slug === slug)!;
  const needOf = new Map((needs.get(slug) ?? []).map((n) => [n.indicator, n]));
  const chosen = picks.get(slug) ?? [];
  const wouldBe = new Map<string, string>(); // the target of an indicator by 2031, as a programme sets it
  for (const p of chosen) split(p.indicator).forEach((i, n) => wouldBe.set(i, split(p.target)[n] ?? ''));

  /** The team's rows of a tab: those about an id of the standard, and the new ones. An unknown id is said, never dropped in silence. */
  const teamOf = (tab: string, known: Set<string>) => {
    const about = new Map<string, Entry>(), fresh: Entry[] = [];
    for (const e of team.entries.get(tab) ?? []) {
      if (known.has(e.id)) { if (about.has(e.id)) warn(`${e.where}: id "${e.id}" është dy herë; vlen rreshti i fundit`); about.set(e.id, e); continue; }
      if (e.teksti === '') { warn(e.id ? `${e.where}: id "${e.id}" nuk është te standardi` : `${e.where}: pa id dhe pa tekst`); continue; }
      if (e.id) warn(`${e.where}: id "${e.id}" nuk është te standardi; merret si diçka e re`);
      fresh.push({ ...e, id: e.id || `ekipi:${e.where.replace(/^(\w+), rreshti /, '$1-')}` });
    }
    return { about, fresh };
  };
  const wanted = (e: Entry | undefined, byMethod: boolean) => e?.vendimi !== 'jo' && (e?.vendimi === 'po' || e?.renditja != null || byMethod);
  const order = (e: Entry | undefined, byMethod: Value) => e?.renditja ?? 100 + (typeof byMethod === 'number' ? byMethod : 90);

  // Figures
  const S: Row[] = [];
  const figure = (id: string, r: Row) => S.push({ id, objektivi: num(needOf.get(id)?.goal ?? ''), nevoja: num(needOf.get(id)?.need ?? ''), ...r });
  figure('indeksi', { treguesi: 'Indeksi i aksesit në shërbime', vlera: city.index, njesia: '0–100', viti: 2026, burimi: 'Plani27, nga OpenStreetMap' });
  figure('indeksi.vendi', { treguesi: `Vendi sipas indeksit (nga ${city.rankOf ?? 61})`, vlera: city.rank, njesia: 'vendi', viti: 2026, burimi: 'Plani27, nga OpenStreetMap' });
  const latest = new Map<string, string>();
  for (const f of facts.get(slug) ?? []) if (f.year >= (latest.get(f.variable) ?? '')) latest.set(f.variable, f.year);
  for (const f of facts.get(slug) ?? []) {
    const v = variables.get(f.variable)!, src = sources.get(f.source);
    figure(f.year === latest.get(f.variable) ? f.variable : `${f.variable}@${f.year}`, { treguesi: v.label, vlera: num(f.value), njesia: v.unit, viti: num(f.year),
      burimi: src?.label ?? f.source, url: src?.url ?? '', shenim: f.proxy ? 'Shifër e qarkut, jo e bashkisë' : '' });
  }
  for (const [id, rows] of group(smp.filter((r) => parts.includes(r.slug)), (r) => r.tregues)) {
    const known = rows.filter((r) => r.vlera !== '' && !r.pa_shirit);
    if (known.length !== parts.length) continue; // no figure for a part: none for the whole
    const total = known.reduce((n, r) => n + people.get(r.slug)!, 0);
    const value = parts.length === 1 ? Number(known[0].vlera) : Number((known.reduce((n, r) => n + Number(r.vlera) * people.get(r.slug)!, 0) / total).toFixed(2));
    figure(`smp:${id}`, { treguesi: rows[0].emri, vlera: value, njesia: rows[0].njesia, viti: 2024, burimi: `AMVV, SMP 2024, f. ${rows[0].faqe}`,
      shenim: [parts.length > 1 ? 'Mesatare e bashkive të bashkuara, sipas popullsisë' : '', smpRole.get(id)?.pse ?? ''].filter(Boolean).join('. ') });
  }
  for (const [code, rows] of group(budget.filter((r) => parts.includes(r.slug) && r.shpenzime_2026_mije_lek), (r) => r.kodi)) {
    figure(`buxheti:${code}`, { treguesi: rows[0].funksioni, vlera: rows.reduce((n, r) => n + Number(r.shpenzime_2026_mije_lek), 0), njesia: 'mijë lekë', viti: 2026,
      burimi: 'Buxheti i bashkisë 2026', url: rows[0].burimi_shpenzimeve, shenim: rows.length < parts.length ? `Vetëm ${rows.map((r) => r.slug).join(', ')}` : '' });
  }

  // Units: one row each, its columns named by the ids of the figures.
  const keys = Object.keys(pillars);
  const units = merged.find((m) => m.city.slug === slug)?.units ?? (json(`data/generated/cities/${slug}.json`).units as Unit[]);
  const Njesite: Row[] = units.map((u) => {
    const rows = parts.flatMap((p) => voters.get(`${p}/${u.slug}`) ?? []).slice(0, 1);
    return { id: u.slug, emri: u.name, lloji: u.kind === 'rural' ? 'fshat' : 'qytet', 'infrastructure.homes': u.homes, zgjedhes_2023: num(rows[0]?.zgjedhes ?? ''), pjesemarrja_2023: num(rows[0]?.pjesemarrja ?? ''),
      me_keq: keys.filter((k) => priorityPillars.includes(k) && u.access[k] < 85).sort((a, b) => u.access[a] - u.access[b]).slice(0, 3).map((k) => pillars[k].label).join('; '),
      ...Object.fromEntries(keys.map((k) => [`services.${k}.access`, u.access[k]])) };
  });
  const unitById = new Map(Njesite.map((u) => [String(u.id), u]));
  const placeName = (v: string) => String(unitById.get(v)?.emri ?? v);

  // The team's figures replace ours, here and in what is counted from them.
  const figureById = new Map(S.map((r) => [String(r.id), r]));
  const units_ = new Set(units.map((u) => u.slug));
  for (const e of team.entries.get('Shifrat') ?? []) {
    const v = Number(String(e.vlera).replace(',', '.'));
    if (e.vlera === '' || !Number.isFinite(v)) { warn(`${e.where}: vlera "${e.vlera}" nuk është numër`); continue; }
    if (e.vendi) {
      const u = unitById.get(e.vendi);
      if (!u) warn(`${e.where}: njësia "${e.vendi}" nuk është te Njesite`);
      else if (!(e.id in u) || ['id', 'emri', 'lloji', 'me_keq'].includes(e.id)) warn(`${e.where}: për njësitë nuk ka shifër "${e.id}"`);
      else { u[e.id] = v; u.nga_ekipi = [u.nga_ekipi, e.id].filter(Boolean).join('; '); }
      continue;
    }
    const r = figureById.get(e.id);
    if (!r) { warn(`${e.where}: shifra "${e.id}" nuk është te standardi`); continue; }
    Object.assign(r, { vlera_jone_e_vjeter: r.vlera, vlera: v, burimi: e.burimi || 'Ekipi, pa burim', url: '' });
    if (!e.burimi) warn(`${e.where}: shifra "${e.id}" nuk ka burim`);
    if (needOf.has(e.id)) warn(`${e.where}: "${e.id}" ndikon te zgjedhja e masave; metoda e merr parasysh vetëm kur shifra ndryshohet te të dhënat e projektit`);
  }
  const valueOf = (id: string) => { const v = figureById.get(id)?.vlera; return typeof v === 'number' ? v : null; };

  // Measures and the programme
  const asked = (team.set.get('drejtimi') || 'flamingo').toLowerCase();
  const direction = directionKeys.find((d) => d === asked);
  if (!direction) throw new Error(`Qyteti: drejtimi "${asked}" nuk njihet. ${settings[0][1]}`);
  const position = new Map<string, Map<string, number>>();
  for (const d of directionKeys) {
    const weight = (p: Record<string, string>) => Math.max(0, ...split(p.indicator).map((i) => Number(needOf.get(i)?.need ?? 0)));
    const rows = chosen.filter((p) => p.direction === d && p.kind !== 'core').sort((a, b) => weight(b) - weight(a) || Number(b.lists) - Number(a.lists) || a.measure.localeCompare(b.measure));
    position.set(d, new Map(rows.map((p, i) => [p.measure, i + 1])));
  }
  // With no direction: the policies of the city's page, in the order the materials print them.
  const print = printed[slug], here = new Map(adapted[slug].policies.map((p) => [p.id, p]));
  position.set('flamingo', new Map(print.policies.map((p, i) => [p.id, i + 1])));
  for (const p of chosen) if (p.lists && p.direction !== 'flamingo' && lists(p.measure, p.direction) !== Number(p.lists)) throw new Error(`${p.measure}, ${p.direction}: ${lists(p.measure, p.direction)} lista këtu, ${p.lists} te programmes.csv`);
  const core = new Set(direction === 'flamingo' ? adapted[slug].core.map((p) => p.id) : chosen.filter((p) => p.kind === 'core').map((p) => p.measure));
  /** Why the policy is on the city's page: its figures with the target, or else what a report says. */
  const whyHere = (id: string) => {
    const p = here.get(id);
    if (!p) return '';
    const say = (i: string, v: Value) => `${comma(v)}${percent(i)}`;
    const figures = p.needs.flatMap((n) => n.figures).filter((f) => indicatorLabel.has(f.indicator))
      .map((f) => `${indicatorLabel.get(f.indicator)}: ${say(f.indicator, valueOf(f.indicator) ?? f.value)}${f.target === undefined ? '' : ` → ${say(f.indicator, f.target)}`}`);
    return figures.join('; ') || p.evidence[0]?.say || '';
  };
  const Politikat: Row[] = ours.map((r) => ({
    id: r.id, titulli: r.titulli, pershkrimi: r.pershkrimi, sherbimi: r.kompetenca, parimet: r.parimet, kornizat: r.kornizat, kosto: spec.costLabels[r.kosto] ?? '', gjendja: r.gjendja, treguesi: r.treguesi,
    pse_ketu: (direction === 'flamingo' && whyHere(r.id)) || split(r.treguesi).flatMap((i) => { const n = needOf.get(i); return n ? [`${indicatorLabel.get(i)}: ${comma(n.value)}${percent(i)}${wouldBe.get(i) && wouldBe.get(i) !== n.value ? ` → ${comma(wouldBe.get(i)!)}${percent(i)}` : ''}`] : []; }).join('; '),
    listat_majtas: lists(r.id, 'majtas'), listat_gjelber: lists(r.id, 'gjelber'), listat_qender: lists(r.id, 'qender'), listat_djathtas: lists(r.id, 'djathtas'),
    berthame: core.has(r.id) ? 'po' : '', ...Object.fromEntries(directionKeys.map((d) => [d, position.get(d)!.get(r.id) ?? ''])),
  }));
  const P = teamOf('Politikat', new Set(ours.map((r) => r.id)));
  for (const e of P.about.values()) if (core.has(e.id) && e.vendimi === 'jo') warn(`${e.where}: "${e.id}" është bërthamë, në çdo program Flamingo; mbetet`);
  const principles = Object.keys(spec.flamingoPrinciples), linked = (e: Entry | undefined, from: string[]) => (e?.lidhjet ?? []).filter((x) => from.includes(x));
  const programme: Row[] = [
    ...Politikat.filter((r) => !core.has(String(r.id)) && wanted(P.about.get(String(r.id)), r[direction] !== '')).map((r) => ({ r, e: P.about.get(String(r.id)), by: r[direction] })),
    ...P.fresh.filter((e) => wanted(e, false)).map((e) => ({ r: { id: e.id, titulli: e.teksti, sherbimi: linked(e, services.map((s) => s.id)).join('; '), gjendja: 'ekipi' } as Row, e: e as Entry | undefined, by: '' as Value })),
  ].sort((a, b) => order(a.e, a.by) - order(b.e, b.by)).map(({ r, e }, i) => ({ renditja: i + 1, id: r.id, masa: e?.teksti || r.titulli, pershkrimi: r.pershkrimi ?? '', pse_ketu: r.pse_ketu ?? '', vendi: placeName(e?.vendi ?? ''), kosto: r.kosto ?? '', sherbimi: r.sherbimi ?? '',
    parimet: [...split(String(r.parimet ?? '')), ...linked(e, principles)].join('; '), kornizat: [...split(String(r.kornizat ?? '')), ...linked(e, Object.keys(spec.frameworks))].join('; '), gjendja: r.gjendja, nga: e ? 'ekipi' : 'metoda' }));
  const inProgramme = [...programme, ...Politikat.filter((r) => core.has(String(r.id))).map((r) => ({ renditja: 'bërthamë', id: r.id, masa: P.about.get(String(r.id))?.teksti || r.titulli, pershkrimi: r.pershkrimi, kosto: r.kosto, sherbimi: r.sherbimi, parimet: r.parimet, kornizat: r.kornizat, gjendja: r.gjendja, nga: 'bërthama' } as Row))];
  const count = (key: string, ids: string[]) => inProgramme.filter((r) => split(String(r[key] ?? '')).some((x) => ids.includes(x))).length;
  const check = (n: number, name: string) => { if (!n) warn(`programi nuk ka asnjë pikë për: ${name}`); return n ? 'në rregull' : 'MUNGON'; };

  // Problems
  const worstIn = (k: string) => [...Njesite].filter((u) => Number(u['infrastructure.homes']) >= 50).sort((a, b) => Number(a[`services.${k}.access`]) - Number(b[`services.${k}.access`])).slice(0, 3).map((u) => `${u.emri} ${comma(u[`services.${k}.access`])}%`).join('; ');
  /** First the problems of the materials, in their words; then the other needs, which enter a material only when the team picks them. */
  const problemId = (indicator: string) => indicator.replace(/^services\.(\w+)\.access$/, 'akses:$1');
  const answer = new Map(print.lacks.map((l) => [problemId(l.indicator), l.policy]));
  const Mungesat: Row[] = print.lacks.map((l, i) => {
    const f = figureById.get(l.indicator), k = l.indicator.match(/^(?:services|units)\.([a-z]+)/)?.[1] ?? '';
    // A better figure from the team is not in our sentence: the label and the figure instead.
    const changed = f?.vlera_jone_e_vjeter !== undefined;
    if (changed) warn(`Problemet: "${problemId(l.indicator)}" ka shifër të re nga ekipi; shkruaj fjalinë e materialeve te "teksti"`);
    return { id: problemId(l.indicator), titulli: changed ? `${comma(f!.vlera)}${percent(l.indicator)} ${indicatorLabel.get(l.indicator)}` : `${l.value} ${l.text}`, ku_me_keq: keys.includes(k) ? worstIn(k) : '', burimi: changed ? f!.burimi : l.source, url: f?.url ?? '', radha_e_metodes: i + 1 };
  });
  for (const l of facts_.lacks) {
    const k = keys.find((x) => l.text.includes(` ${pillars[x].label.toLowerCase()} `));
    if (!k) throw new Error(`Mungesa pa shërbim: ${l.text}`);
    if (!answer.has(`akses:${k}`)) Mungesat.push({ id: `akses:${k}`, titulli: `${l.value} ${l.text}`, ku_me_keq: worstIn(k), burimi: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', radha_e_metodes: Mungesat.length + 1 });
  }
  [...needOf.values()].filter((n) => Number(n.need) > 0 && !n.indicator.endsWith('.access') && !answer.has(n.indicator)).sort((a, b) => Number(b.need) - Number(a.need)).forEach((n) => {
    const f = figureById.get(n.indicator), v = valueOf(n.indicator) ?? n.value;
    Mungesat.push({ id: n.indicator, titulli: `${indicatorLabel.get(n.indicator)}: ${comma(v)}${percent(n.indicator)}`, hollesi: `Objektivi: ${comma(n.goal)}${percent(n.indicator)}`, burimi: f?.burimi ?? '', url: f?.url ?? '', radha_e_metodes: Mungesat.length + 1 });
  });
  const Skandalet: Row[] = parts.flatMap((p) => (editorial[p]?.scandals ?? []).map((x, i) => ({ id: `skandal:${p}:${x.date ?? i}`, titulli: x.title, hollesi: x.summary ?? '', gjendja: [x.stage, x.status === 'draft' ? 'draft' : ''].filter(Boolean).join(', '), data: x.date ?? '', burimi: (x.sources ?? []).map((s) => s.label).join('; '), url: x.sources?.[0]?.url ?? '' })));
  const Debatet: Row[] = debates.map((d) => ({ id: `debat:${d.id}`, titulli: d.pyetja, hollesi: d.pse, njera_ane: d.njera_ane, ana_tjeter: d.ana_tjeter }));
  const known = [...Mungesat, ...Skandalet, ...Debatet], B = teamOf('Problemet', new Set(known.map((r) => String(r.id))));
  const Problemet: Row[] = [
    ...known.filter((r) => wanted(B.about.get(String(r.id)), typeof r.radha_e_metodes === 'number')).map((r) => ({ r, e: B.about.get(String(r.id)) })),
    ...B.fresh.map((e) => ({ r: { id: e.id, titulli: e.teksti, burimi: e.burimi } as Row, e: e as Entry | undefined })).filter(({ e }) => wanted(e, false)),
  ].sort((a, b) => order(a.e, a.r.radha_e_metodes) - order(b.e, b.r.radha_e_metodes)).map(({ r, e }, i) => ({ renditja: i + 1, ne_materiale: '', id: r.id, teksti: e?.teksti || r.titulli, vendi: placeName(e?.vendi ?? ''), burimi: e?.burimi || r.burimi || '', nga: e ? 'ekipi' : 'metoda' }));
  // The materials: three problems, ours or the team's, each with the policy that answers it while the team keeps that policy.
  // One of ours whose policy is not in the programme steps aside, unless the team asked for it.
  const kept = new Set(programme.map((p) => p.id));
  const shown = Problemet.filter((r) => r.nga === 'ekipi' || kept.has(answer.get(String(r.id)) ?? '')).slice(0, 3);
  if (shown.length < Math.min(3, print.lacks.length)) warn(`Materialet: vetëm ${shown.length} probleme kanë politikë në këtë program; shto të tjera te Problemet`);
  for (const r of shown) r.ne_materiale = 'po';
  const own_ = shown.map((r) => programme.find((p) => p.id === answer.get(String(r.id)))), free = programme.filter((p) => !own_.includes(p));
  const answers = shown.map((r, i) => {
    const p = own_[i] ?? free.shift();
    if (!own_[i] && p) warn(`Materialet: problemi "${r.teksti}" del me politikën "${p.masa}"; kontrollo që i përgjigjet, ose shkruaj të dyja te Tekstet`);
    return p;
  });
  for (const p of programme.slice(0, 3)) if (p.nga === 'ekipi' && !answers.includes(p)) warn(`Materialet: "${p.masa}" del te fleta e programit, jo te posteri; për poster shto te Problemet problemin që zgjidh`);
  for (const r of shown) if (String(r.id).startsWith('skandal:')) warn(`"${r.id}" del në materiale: dikush duhet ta ketë lexuar burimin dhe formulimin`);

  // Profiles
  const G = teamOf('Profilet', new Set(groups.map((g) => g.id)));
  const Profilet: Row[] = [
    ...groups.map((g) => {
      const [a, b] = [g.count?.[0], g.count?.[1]].map((x) => (x ? valueOf(x) : null)), e = G.about.get(g.id);
      const n = a === null || (g.count?.[1] && b === null) ? '' : Math.round((b === null ? a : (a * b) / 100) / 100) * 100;
      return { id: g.id, grupi: g.name, sa_jane: n, nga_treguesi: (g.count ?? []).join(' × '), nevojat: split(g.needs).map((i) => (valueOf(i) === null ? '' : `${indicatorLabel.get(i)}: ${comma(valueOf(i)!)}${percent(i)}`)).filter(Boolean).join('\n'), sherbimet: g.services,
        masat: ours.filter((m) => split(g.services).includes(m.kompetenca) || split(m.treguesi).some((i) => split(g.needs).includes(i))).map((m) => m.id).join('; '), mesazhi: e?.teksti ?? '', ku_i_gjejme: placeName(e?.vendi ?? ''), renditja: e?.renditja ?? '' };
    }),
    ...G.fresh.map((e) => ({ id: e.id, grupi: e.id.startsWith('ekipi:') ? '' : e.id, sherbimet: linked(e, services.map((s) => s.id)).join('; '), mesazhi: e.teksti, ku_i_gjejme: placeName(e.vendi), renditja: e.renditja ?? '' })),
  ];

  // Texts of the materials
  const ids = Object.keys(textFields) as TextKey[];
  const defaults = defaultTexts({ slug, name: place.name, ...printed[slug], url: '', reportUrl: '' });
  const bodies = new Map(print.policies.map((p) => [p.id, p.body]));
  /** The first statement of a description, as short() in adapt.py. */
  const short = (s: string) => { const line = s.replace(/^Kudo: /, '').split('. ')[0].split('; ')[0].replace(/\.$/, ''); return line && `${line[0].toUpperCase()}${line.slice(1)}.`; };
  const sheetLine = (r: Row) => { const body = bodies.get(String(r.id)) ?? short(String(r.pershkrimi)); return body ? `${r.masa} | ${body}` : String(r.masa); };
  const subject = team.set.get('subjekti');
  const live: Partial<Record<TextKey, string>> = { mungesat: shown.map((r) => r.teksti).join('\n'), propozimet: answers.map((p) => p?.masa ?? '').join('\n').trimEnd(), politikat: programme.slice(0, 10).map(sheetLine).join('\n'), burimet: [...new Set(shown.map((r) => String(r.burimi)).filter(Boolean))].join('; '), ...(subject ? { pergjegjesia: `Prodhuar nën përgjegjësinë ligjore të ${subject}` } : {}) };
  const own = new Map<string, Entry>();
  for (const e of team.entries.get('Tekstet') ?? []) { if (!ids.includes(e.id as TextKey)) warn(`${e.where}: teksti "${e.id}" nuk është te Materialet`); else if (e.teksti) own.set(e.id, e); }
  const texts: Partial<Record<TextKey, string>> = {};
  const Materialet: Row[] = ids.map((k) => {
    const f = textFields[k] as { label: string; hint?: string; lines?: number }, value = own.get(k)?.teksti ?? live[k] ?? defaults[k];
    if (value !== defaults[k]) texts[k] = value;
    const state = k === 'pergjegjesia' && value.includes('[') ? 'plotëso subjektin te Qyteti' : f.lines && value.split('\n').length > f.lines ? `më shumë se ${f.lines} rreshta` : 'në rregull';
    if (state !== 'në rregull') warn(`Materialet, ${f.label}: ${state}`);
    return { id: k, fusha: f.label, teksti: value, nga: own.has(k) ? 'ekipi' : live[k] !== undefined ? 'programi, problemet ose Qyteti' : 'i zakonshëm', kontrolli: state, udhezim: f.hint ?? '' };
  });

  const areaOf = new Map(europeanAreas.flatMap(([area, ks]) => ks.map((k) => [k, area] as const)));
  const figureCols: Cols = [['id', 36], ['treguesi', 56], ['vlera', 12], ['njesia', 22], ['viti', 8], ['objektivi', 11, 'Ligji, standardi ose bashkitë më të mira të ngjashme.'], ['nevoja', 10, '0: objektivi u arrit, 1: mungesa më e madhe. Bosh: nuk llogaritet si nevojë.'], ['burimi', 46], ['url', 34], ['shenim', 46], ['vlera_jone_e_vjeter', 12, 'Vlera e të dhënave tona, kur ekipi dha një tjetër.']];
  const isElection = /^governance\.(registered_voters|turnout|mayor|parliament)/;
  const figureTabs: [string, string, (id: string) => boolean][] = [
    ['Aksesi', 'Indeksi, aksesi në këmbë dhe numri i objekteve, nga OpenStreetMap.', (id) => id.startsWith('indeksi') || /^services\.\w+\.\w+/.test(id)],
    ['Popullsia', 'Sa banorë janë dhe si jetojnë: mosha, arsimi, puna, ndihma.', (id) => /^(population|social)\./.test(id)],
    ['Infrastruktura', 'Banesat, uji, shkollat dhe shëndetësia: kapaciteti.', (id) => /^(services|infrastructure)\./.test(id)],
    ['Zgjedhjet', 'Zgjedhësit, pjesëmarrja dhe rezultatet 2023 dhe 2025.', (id) => isElection.test(id)],
    ['Qeverisja', 'Planet, publikimi i buxhetit, rastet dhe ndërprerjet e mandatit.', (id) => id.startsWith('governance.')],
    ['Buxheti', 'Shpenzimet 2026 sipas funksionit, në mijë lekë.', (id) => id.startsWith('buxheti:')],
    ['SMP', 'Sistemi i Matjes së Performancës 2024, që raporton vetë bashkia.', (id) => id.startsWith('smp:')],
  ];
  const tabOf = (id: Value) => figureTabs.findIndex(([, , has]) => has(String(id)));
  for (const r of S) if (tabOf(r.id) < 0) throw new Error(`Treguesi ${r.id} nuk ka fletë`);
  const problemCols: Cols = [['id', 34], ['titulli', 66], ['hollesi', 70]], source: Cols = [['burimi', 40], ['url', 40]];
  const tabs: Tab[] = [
    { name: 'Programi', family: 'rezultatet', about: `${direction === 'flamingo' ? 'Politikat e faqes së bashkisë' : `Programi i drejtimit "${directions[direction]}"`}, pas vendimeve të ekipit. Dhjetë të parat dalin te materiali Programi.`, rows: inProgramme, cols: [['renditja', 11], ['id', 28], ['masa', 60], ['pershkrimi', 70], ['pse_ketu', 60], ['vendi', 20], ['kosto', 18], ['sherbimi', 24], ['parimet', 28], ['kornizat', 28], ['gjendja', 10], ['nga', 10]] },
    { name: 'Problemet', family: 'rezultatet', about: 'Problemet e zgjedhura. Ato me "po" te ne_materiale dalin në poster, secila me politikën që i përgjigjet.', rows: Problemet, cols: [['renditja', 11], ['ne_materiale', 12], ['id', 34], ['teksti', 80], ['vendi', 20], ['burimi', 40], ['nga', 10]] },
    { name: 'Materialet', family: 'rezultatet', about: 'Tekstet që shkojnë në poster, fletëpalosje, story… id-të për fletën Tekstet.', rows: Materialet, cols: [['id', 16], ['fusha', 32], ['teksti', 80], ['nga', 28], ['kontrolli', 26], ['udhezim', 50]] },
    { name: 'Politikat', family: 'masat', about: 'Të gjitha masat tona dhe ku i vendos metoda. "flamingo" (pa drejtim) janë politikat e faqes së bashkisë. id-të për fletën Politikat.', rows: Politikat, cols: [['id', 28], ['titulli', 56], ['pershkrimi', 70], ['sherbimi', 22], ['parimet', 28], ['kornizat', 28], ['kosto', 18], ['gjendja', 10, 'draft: teksti nuk është miratuar ende'], ['treguesi', 32], ['pse_ketu', 60, 'Shifra e bashkisë sot → synimi 2031'],
      ...(['majtas', 'gjelber', 'qender', 'djathtas'] as const).map((d) => [`listat_${d}`, 9, `Sa lista evropiane (${directions[d].toLowerCase()}) e propozojnë`] as Cols[number]), ['berthame', 10, 'po: në çdo program Flamingo'], ...directionKeys.map((d) => [d, 10, `Vendi në programin "${directions[d]}". Bosh: metoda nuk e zgjodhi.`] as Cols[number])] },
    { name: 'Profilet', family: 'masat', about: 'Kujt i flasim, sa janë dhe çfarë u duhet. DRAFT: grupet dhe lidhjet i propozon Plani27.', rows: Profilet, cols: [['id', 24], ['grupi', 36], ['sa_jane', 11, 'I rrumbullakosur në qindëshe. Bosh: nuk kemi shifër.'], ['nga_treguesi', 36], ['nevojat', 60], ['sherbimet', 46], ['masat', 60], ['mesazhi', 50, 'Nga ekipi'], ['ku_i_gjejme', 30, 'Nga ekipi'], ['renditja', 10, 'Nga ekipi']] },
    { name: 'Mungesat', family: 'problemet', about: 'Çfarë mungon sipas të dhënave. Hyjnë vetë te Problemet.', rows: Mungesat, cols: [...problemCols, ['ku_me_keq', 50, 'Njësitë me aksesin më të ulët. Shërbimi mund të mungojë vetëm në OpenStreetMap: kontrolloje.'], ...source, ['radha_e_metodes', 11]] },
    { name: 'Skandalet', family: 'problemet', about: 'Akuza dhe çështje me burim, disa draft. Hyjnë te Problemet vetëm kur i zgjedh ekipi.', rows: Skandalet, cols: [...problemCols, ['gjendja', 16], ['data', 12], ...source] },
    { name: 'Debatet', family: 'problemet', about: 'Çështje me dy anë. Hyjnë te Problemet vetëm kur i zgjedh ekipi.', rows: Debatet, cols: [...problemCols, ['njera_ane', 50], ['ana_tjeter', 50]] },
    { name: 'Njesite', family: 'shifrat', about: 'Njësitë administrative: banesat, zgjedhësit dhe sa përqind e banimit e ka çdo shërbim afër. id-të për kolonën "vendi".', rows: Njesite, cols: [['id', 20], ['emri', 24], ['lloji', 9], ['me_keq', 46, 'Tre shërbimet me aksesin më të ulët, nën 85%'], ['infrastructure.homes', 12, 'Ndërtesa banimi'], ['zgjedhes_2023', 12], ['pjesemarrja_2023', 12, '%'], ...keys.map((k) => [`services.${k}.access`, 13, `${pillars[k].label}: % e banimit që e ka afër, në këmbë. 0 mund të jetë edhe mungesë te OpenStreetMap.`] as Cols[number]), ['nga_ekipi', 24, 'Shifrat që i dha ekipi']] },
    ...figureTabs.map(([name, about], i): Tab => ({ name, about, family: 'shifrat', cols: figureCols, rows: S.filter((r) => tabOf(r.id) === i) })),
    { name: 'Parimet', family: 'kornizat', about: 'Parimet Flamingo. Çdo program duhet të ketë të paktën një pikë për secilin.', cols: [['id', 18], ['emri', 40], ['shpjegimi', 90], ['ne_program', 12], ['kontrolli', 14]],
      rows: Object.entries<{ label: string; hint: string }>(spec.flamingoPrinciples).map(([id, x]) => { const n = count('parimet', [id]); return { id, emri: x.label, shpjegimi: x.hint, ne_program: n, kontrolli: check(n, x.label) }; }) },
    { name: 'FushatEvropiane', family: 'kornizat', about: 'Fushat evropiane që çdo program duhet t’i prekë.', cols: [['id', 14], ['emri', 40], ['kornizat', 50], ['ne_program', 12], ['kontrolli', 14]],
      rows: europeanAreas.map(([emri, ks], i) => { const n = count('kornizat', [...ks]); return { id: `fusha-${i + 1}`, emri, kornizat: ks.join('; '), ne_program: n, kontrolli: check(n, emri) }; }) },
    { name: 'Kornizat', family: 'kornizat', about: 'Standardet dhe ligjet evropiane e ndërkombëtare ku mbështeten masat.', cols: [['id', 16], ['emri', 80], ['nga', 44], ['fusha', 28], ['ne_program', 12], ['url', 60]],
      rows: Object.entries<{ short: string; name: string; by: string; url: string }>(spec.frameworks).map(([id, f]) => ({ id, emri: `${f.short}: ${f.name}`, nga: f.by, fusha: areaOf.get(id) ?? '', ne_program: count('kornizat', [id]), url: f.url })) },
    { name: 'VijatEKuqe', family: 'kornizat', about: 'Çfarë nuk lejohet në asnjë drejtim. Kontrollohet duke lexuar.', cols: [['id', 14], ['emri', 100]], rows: redLines.map((emri, i) => ({ id: `vija-${i + 1}`, emri })) },
    { name: 'Sherbimet', family: 'kornizat', about: 'Kush e ka në dorë çdo shërbim: çfarë mund të premtojë një kryetar bashkie dhe çfarë jo.', cols: [['id', 28], ['fusha', 18], ['sherbimi', 46], ['kush_vendos', 13, 'qendrore: qeveria, mos e premto'], ['bashkia', 60], ['qeveria', 50], ['mund_te_premtohet', 50], ['financimi', 44], ['baza_ligjore', 36], ['ne_program', 12]],
      rows: services.map((s) => ({ id: s.id, fusha: s.fusha, sherbimi: s.sherbimi, kush_vendos: s.kompetenca, bashkia: s.bashkia, qeveria: s.qeveria, mund_te_premtohet: s.kandidati, financimi: s.financimi, baza_ligjore: s.baza, ne_program: count('sherbimi', [s.id]) })) },
  ];
  // Every id in one searchable list, with the team's tab it goes to.
  const goes: Record<string, string> = { Politikat: 'Politikat', Profilet: 'Profilet', Mungesat: 'Problemet', Skandalet: 'Problemet', Debatet: 'Problemet', Materialet: 'Tekstet', Njesite: 'kolona "vendi"', Parimet: 'kolona "lidhjet"', Kornizat: 'kolona "lidhjet"', Sherbimet: 'kolona "lidhjet"', ...Object.fromEntries(figureTabs.map(([n]) => [n, 'Shifrat'])) };
  const index = tabs.filter((t) => goes[t.name]).flatMap((t) => t.rows.filter((r) => !String(r.id).startsWith('ekipi:')).map((r) => ({ id: r.id, cfare: r.titulli ?? r.treguesi ?? r.sherbimi ?? r.grupi ?? r.emri ?? r.fusha, fleta: t.name, shkruhet_te: goes[t.name] })));
  tabs.unshift({ name: 'Id', family: 'rezultatet', about: 'Të gjitha id-të në një listë: kërko me Ctrl+F, kopjo id-në te skedari i ekipit.', rows: index, cols: [['id', 40], ['cfare', 80], ['fleta', 18], ['shkruhet_te', 24, 'Fleta ose kolona e skedarit të ekipit']] });
  // A link to an id that does not exist is a typing error.
  const all = new Set([...index.map((r) => String(r.id))]);
  for (const e of [...team.entries.values()].flat()) for (const l of e.lidhjet) if (!all.has(l)) warn(`${e.where}: lidhja "${l}" nuk është te standardi`);
  return { tabs, texts, name: place.name, fresh: P.fresh.length + B.fresh.length + G.fresh.length, used: P.about.size + B.about.size + G.about.size + own.size + (team.entries.get('Shifrat')?.length ?? 0) };
}
const priorityPillars = json('data/generated/analysis/pillars.json').priorityPillars as string[];

// Writing ------------------------------------------------------------------------------------------------------------
const colours: Record<Family | 'ekipi', string> = { rezultatet: 'FFFFC9E3', masat: 'FFFBE7A8', problemet: 'FFF8CDBE', shifrat: 'FFCFE6F2', kornizat: 'FFDAD5F3', ekipi: 'FFFFF2B8' };
const familyNames: Record<Family, string> = { rezultatet: 'Rezultatet dhe lista e id-ve', masat: 'Masat dhe profilet', problemet: 'Problemet', shifrat: 'Situata', kornizat: 'Kornizat dhe shërbimet' };
const fill = (argb: string) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } }) as const;
const newBook = () => Object.assign(new ExcelJS.Workbook(), { creator: 'Plani27' });

function guide(wb: ExcelJS.Workbook, rows: string[][]) {
  const ws = wb.addWorksheet('Lexo', { views: [{ showGridLines: false }] });
  ws.columns = [{ width: 24 }, { width: 110 }];
  ws.addRows(rows);
  ws.eachRow((r) => {
    const title = !r.getCell(2).value;
    r.alignment = { wrapText: !title, vertical: 'top' };
    if (title) r.font = { bold: true, size: r.number === 1 ? 16 : 12 }; else r.getCell(1).font = { bold: true };
  });
}
function sheet(wb: ExcelJS.Workbook, name: string, cols: Cols, colour: string) {
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }], properties: { tabColor: { argb: colour } } });
  ws.columns = cols.map(([key, width]) => ({ key, width }));
  cols.forEach(([key, , note], i) => { const c = ws.getCell(1, i + 1); c.value = key; c.font = { bold: true }; c.fill = fill(colour); if (note) c.note = note; });
  return ws;
}

async function writeStandard(file: string, tabs: Tab[], name: string, warnings: string[]) {
  const wb = newBook();
  guide(wb, [[`${name}: skedari standard`], [`Krijuar më ${new Date().toISOString().slice(0, 10)}. Mos shkruaj këtu: rishkruhet çdo herë. Vendimet dhe shtesat shkojnë te skedari i ekipit.`], [],
    ...(warnings.length ? [['Për t’u parë'], ...warnings.map((w, i) => [String(i + 1), w]), []] : []),
    ...(Object.keys(familyNames) as Family[]).flatMap((f) => [[familyNames[f]], ...tabs.filter((t) => t.family === f).map((t) => [t.name, t.about]), []])]);
  for (const t of tabs) {
    const ws = sheet(wb, t.name, t.cols, colours[t.family]);
    for (const r of t.rows) ws.addRow(Object.fromEntries(t.cols.map(([k]) => [k, r[k] === '' ? null : r[k]]))).alignment = { wrapText: true, vertical: 'top' };
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(2, t.rows.length + 1), column: t.cols.length } };
  }
  await wb.xlsx.writeFile(file);
}

async function newTeam(file: string, name: string, slug: string) {
  const wb = newBook();
  guide(wb, [[`${name}: skedari i ekipit`], ['Këtu shkruan ekipi. Asgjë nuk mbishkruhet.'], [],
    ['Si punohet'], ['Për diçka që ekziston', `Kopjo id-në nga ${slug}-standard.xlsx (fleta "Id") dhe shkruaj vetëm atë që ndryshon.`], ['Për diçka të re', 'Lëre id-në bosh dhe shkruaj "teksti". Shto "po" ose një numër te "renditja" që të hyjë.'], ['Kur mbaron', `Ruaje dhe ekzekuto: node scripts/workbook.ts ${slug}`], [],
    ['Shembuj'], ['Politikat', 'id: banesa-publike · renditja: 1 → kjo masë del e para.'], ['Problemet', 'teksti: Rruga e shkollës pa dritë · vendi: petrele · renditja: 1 → një raportim i ri.'], ['Shifrat', 'id: population.total · vlera: 600000 · burimi: lidhja → shifra jonë zëvendësohet.'], ['Tekstet', 'id: slogani · teksti: slogani ynë.'], [],
    ['Fletët'], ['Qyteti', 'Drejtimi politik dhe subjekti zgjedhor.'], ...Object.entries(teamTabs).map(([n, t]) => [n, t.about]), [],
    ['Kujdes'], ['Banorët', 'Pa emra, pa telefona, pa adresa shtëpie.'], ['Skandalet', 'Shkruaji si "akuzohet", me burim, vetëm pasi t’i ketë lexuar dikush.']]);
  const q = sheet(wb, 'Qyteti', [['id', 16], ['vlera', 40], ['shpjegimi', 90]], colours.ekipi);
  for (const [id, note] of settings) q.addRow([id, null, note]);
  q.getCell(2, 2).dataValidation = { type: 'list', allowBlank: true, formulae: [`"${directionKeys.join(',')}"`] };
  for (const [n, t] of Object.entries(teamTabs)) {
    const ws = sheet(wb, n, t.cols, colours.ekipi), at = t.cols.findIndex(([k]) => k === 'vendimi') + 1;
    for (let i = 1; i <= t.cols.length; i++) ws.getColumn(i).alignment = { wrapText: true, vertical: 'top' };
    if (at) for (let r = 2; r <= 300; r++) ws.getCell(r, at).dataValidation = { type: 'list', allowBlank: true, formulae: ['"po,jo"'] };
  }
  await wb.xlsx.writeFile(file);
}

async function run(slug: string) {
  const name = places.find((p) => p.id === slug)?.name;
  if (!name || !cityFacts[slug]) throw new Error(`Nuk ka bashki "${slug}" në hartën e re. Provo: ${Object.keys(cityFacts).join(', ')}`);
  mkdirSync(outDir, { recursive: true });
  const teamFile = `${outDir}${slug}-ekipi.xlsx`, warnings: string[] = [], warn = (s: string) => { if (!warnings.includes(s)) warnings.push(s); };
  if (!existsSync(teamFile)) { await newTeam(teamFile, name, slug); console.log(`${slug}-ekipi.xlsx: i ri, bosh`); }
  const { tabs, texts, fresh, used } = build(slug, await readTeam(teamFile, warn), warn);
  await writeStandard(`${outDir}${slug}-standard.xlsx`, tabs, name, warnings);
  writeFileSync(`${outDir}${slug}-paketa.json`, JSON.stringify({ lloji: 'plani27-materiale', versioni: 1, krijuar: new Date().toISOString(), bashkia: slug, emri: name, tekstet: texts }, null, 2) + '\n');
  console.log(`${slug}-standard.xlsx: ${tabs[0].rows.length} id në ${tabs.length} fletë; nga ekipi ${used} ndryshime dhe ${fresh} të reja\n${slug}-paketa.json: ${Object.keys(texts).join(', ') || 'asnjë ndryshim: vlejnë tekstet e zakonshme'}`);
  for (const w of warnings) console.warn(`  ! ${w}`);
}

const args = process.argv.slice(2), slugs = args.includes('--all') ? Object.keys(cityFacts) : args.filter((a) => !a.startsWith('--'));
if (!slugs.length) { console.error('Përdorimi: node scripts/workbook.ts <bashkia> | --all  [--dir=<dosja>]'); process.exit(1); }
for (const slug of slugs) await run(slug);
