/**
 * The editorial content of each city, written by the team in a public Google Sheet (one tab per kind of content, one
 * row per item, a `qyteti` column on every tab) and converted to src/editorial/sheets.json, which the site reads and
 * which is committed so changes show in diffs. Works like flamingo-map's scripts/update-data.mjs: each tab is
 * downloaded as CSV, rows that cannot be read are skipped with a warning, and a GitHub Actions workflow
 * (.github/workflows/update-editorial.yml) runs it every 6 hours and commits the JSON when it changed.
 *
 *   node scripts/editorial.ts                    downloads the sheet and writes src/editorial/sheets.json
 *   node scripts/editorial.ts --xlsx file.xlsx   reads a local workbook with the same tabs instead (offline, tests)
 *   node scripts/editorial.ts --template         writes .cache/plani-flamingo.xlsx, pre-filled for all 61 cities, to
 *                                                import into Google Sheets once (File → Import → Replace spreadsheet)
 *
 * The sheet is SHEET_ID below (or EDITORIAL_SHEET_ID), shared as "Anyone with the link: Viewer". Each tab is found
 * by its gid, the number after #gid= in its URL. Tabs: Programi (the commitments of each city, one row per pillar,
 * plus extra rows), Ndërhyrjet (actions per unit), Njësitë (a note per unit), Kandidatët, Karriera, Skandalet,
 * Ngjarjet, Mandatet, and Shërbimet: every service on the map, from OpenStreetMap, where the team marks what is closed or
 * wrong, rates its quality and adds what is missing. Shërbimet only changes the access figures at the next
 * `npm run data` (scripts/build-data.ts reads it from sheets.json); the map shows it at the next build.
 * Columns marked (info) are filled from the data for reference and ignored. Rows whose `qyteti` starts with # are
 * examples and ignored. A missing tab or column stops the script, so a broken sheet never empties the site.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pillarKeys, pillars, type PillarKey } from '../src/data/pillars.ts';
import { program as national } from '../src/data/program.ts';
import { events as seedEvents, formers, mandates as seedMandates, mayors, scandals as seedScandals, serviceExamples } from './editorial-seed.ts';
import { qualities, states, type Quality, type ServiceState } from '../src/data/quality.ts';
import type { Candidate, CityEditorial, CityEvent, Commitment, Mandate, Intervention, Scandal, ServiceEdit, Source, Status } from '../src/editorial/types.ts';

/** The id in the sheet's URL (docs.google.com/spreadsheets/d/<id>/edit), between the quotes. */
const SHEET_ID = process.env.EDITORIAL_SHEET_ID || '';
/** gid of each tab, from its URL (…/edit#gid=123456). */
const TABS: Record<SheetName, string> = {
  Programi: '',
  Ndërhyrjet: '',
  Njësitë: '',
  Kandidatët: '',
  Karriera: '',
  Skandalet: '',
  Ngjarjet: '',
  Mandatet: '',
  Shërbimet: '',
};

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('src/editorial/sheets.json', ROOT).pathname;
const TEMPLATE = new URL('.cache/plani-flamingo.xlsx', ROOT).pathname;

// ---------------------------------------------------------------------------------------------------- vocabularies

const statuses: Record<string, Status> = { draft: 'draft', final: 'final' };
const sides: Record<string, Candidate['side']> = { 'i yni': 'ours', 'në detyrë': 'incumbent', tjetër: 'other', 'ish-kryetar': 'former' };
const runnings: NonNullable<Candidate['running']>[] = ['konfirmuar', 'i-mundshëm', 'nuk-kandidon'];
const stages: Scandal['stage'][] = ['raportim', 'hetim', 'akuzë', 'gjykim', 'vendim', 'mbyllur'];
const kinds: CityEvent['kind'][] = ['zgjedhje', 'dorëheqje', 'shkarkim', 'gjykatë', 'tjetër'];
const stateBySheet = new Map(Object.entries(states).map(([k, v]) => [v.sheet, k as ServiceState]));
const qualityBySheet = new Map(Object.entries(qualities).map(([k, v]) => [v.sheet, k as Quality]));

/** A service as OpenStreetMap has it, from public/data/cities/<slug>.json: pillar, name, [lon, lat], OSM id, unit position. */
interface OsmService { p: PillarKey; n?: string; c: [number, number]; o: string; u?: number }
interface CityRef {
  slug: string; name: string; access: Record<PillarKey, number>;
  units: { slug: string; name: string; homes: number; access: Record<PillarKey, number> }[];
  services: Map<string, OsmService>;
}

async function loadCities(): Promise<CityRef[]> {
  const nat = JSON.parse(await readFile(new URL('src/data/national.json', ROOT), 'utf8'));
  return Promise.all(nat.cities.map(async (c: { slug: string }) => {
    const d = JSON.parse(await readFile(new URL(`src/data/cities/${c.slug}.json`, ROOT), 'utf8'));
    const m = JSON.parse(await readFile(new URL(`public/data/cities/${c.slug}.json`, ROOT), 'utf8'));
    const services = new Map((m.services as OsmService[]).map((s) => [s.o, s]));
    return { slug: d.city.slug, name: d.city.name, access: d.city.access, units: d.units, services };
  }));
}

// ---------------------------------------------------------------------------------------------------- tabs

/** `text`: kept as plain text in the sheet, so Google does not turn dates and years into its own formats. */
interface Col { header: string; width: number; info?: boolean; list?: string; wrap?: boolean; text?: boolean; note?: string }
const SRC = (n: number, withDate = false): Col[] => [
  { header: `burimi ${n}`, width: 22, note: 'Emri i burimit: gazeta, SPAK, KLSH, KQZ…' },
  { header: `url ${n}`, width: 30, note: 'Lidhja e plotë si tekst, që nis me https://' },
  ...(withDate ? [{ header: `data ${n}`, width: 12, text: true, note: 'Data e artikullit: VVVV-MM-DD' }] : []),
];

const sheets = {
  Programi: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'shtylla', width: 13, list: 'shtyllat', note: 'Një nga 7 shtyllat, ose një id e re (uji, mbetjet…) për një angazhim shtesë.' },
    { header: 'etiketa', width: 16, note: 'Vetëm për angazhimet shtesë: emri që shfaqet (Uji, Mbetjet…).' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'titulli', width: 38, wrap: true },
    { header: 'përshkrimi', width: 70, wrap: true },
    { header: 'objektivi', width: 45, wrap: true, note: 'Objektivi i matshëm për 2031.' },
    { header: 'sot', width: 8, info: true },
    { header: 'fillojmë te', width: 34, info: true, wrap: true },
  ],
  Ndërhyrjet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'njësia', width: 18, note: 'Slug-u i njësisë, si në fletën Njësitë (kashar, njesia-5…).' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'titulli', width: 38, wrap: true },
    { header: 'përshkrimi', width: 60, wrap: true },
    { header: 'shtylla', width: 13, list: 'shtyllat' },
    { header: 'ku', width: 26, wrap: true, note: 'Rruga, fshati ose trualli.' },
    { header: 'kostoja', width: 14, text: true },
    { header: 'kur', width: 10, text: true },
  ],
  Njësitë: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'njësia', width: 20 },
    { header: 'emri', width: 22, info: true },
    { header: 'shënimi', width: 80, wrap: true, note: 'Një paragraf që shfaqet në krye të planit të njësisë.' },
  ],
  Kandidatët: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'id', width: 14, note: 'Një fjalë e shkurtër pa hapësira (veliaj, ne…), që lidh personin me karrierën dhe skandalet.' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'krahu', width: 12, list: 'krahet', note: 'i yni: kandidati i Planit Flamingo. në detyrë: kryetari sot. tjetër: të tjerët në garë. ish-kryetar: kryetarë ose kandidatë të mëparshëm, për historinë.' },
    { header: 'emri', width: 24 },
    { header: 'partia', width: 18, note: 'Bosh për një të pavarur.' },
    { header: 'roli', width: 24, note: 'Çfarë bën sot: Kryetar i Bashkisë, Deputet…' },
    { header: 'kandidimi', width: 14, list: 'kandidimet' },
    { header: 'foto', width: 22, note: 'URL ose shteg nën public/ (/images/…).' },
    { header: 'bio', width: 60, wrap: true },
    { header: 'lidhja 1', width: 18 }, { header: 'url lidhja 1', width: 28 },
    { header: 'lidhja 2', width: 18 }, { header: 'url lidhja 2', width: 28 },
  ],
  Karriera: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'kandidati', width: 14, note: 'id-ja nga fleta Kandidatët.' },
    { header: 'vitet', width: 12, text: true, note: '2015–2019, 2019–…' },
    { header: 'roli', width: 36, wrap: true },
    ...SRC(1),
  ],
  Skandalet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'titulli', width: 38, wrap: true },
    { header: 'data', width: 12, text: true, note: 'VVVV-MM-DD, VVVV-MM ose vetëm viti.' },
    { header: 'faza', width: 11, list: 'fazat', note: 'Ku është çështja sipas burimit. Hetimi nuk është dënim.' },
    { header: 'shuma', width: 14, text: true, note: 'Vlera në lekë ose euro, nëse ka.' },
    { header: 'personat', width: 16, note: 'id-të nga Kandidatët, të ndara me presje.' },
    { header: 'partia', width: 20, note: 'Vetëm kur çështja i ngarkohet një partie pa person në Kandidatët, ose ndryshe nga partia e personit.' },
    { header: 'përmbledhja', width: 70, wrap: true, note: 'Çfarë thotë burimi, jo më shumë.' },
    ...SRC(1, true), ...SRC(2, true), ...SRC(3, true),
  ],
  Ngjarjet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'data', width: 12, text: true, note: 'VVVV-MM-DD.' },
    { header: 'lloji', width: 12, list: 'llojet', note: 'zgjedhje, dorëheqje, shkarkim, gjykatë (një vendim gjykate) ose tjetër.' },
    { header: 'titulli', width: 38, wrap: true },
    { header: 'përmbledhja', width: 70, wrap: true },
    { header: 'personat', width: 16, note: 'id-të nga Kandidatët, të ndara me presje.' },
    ...SRC(1), ...SRC(2),
  ],
  Mandatet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'nga', width: 11, text: true, note: 'Viti ose data kur nisi mandati.' },
    { header: 'deri', width: 11, text: true, note: 'Bosh nëse është ende në detyrë.' },
    { header: 'emri', width: 22, note: 'Bosh nëse burimi jep vetëm partinë fituese.' },
    { header: 'kandidati', width: 14, note: 'id-ja nga Kandidatët, nëse personi është aty.' },
    { header: 'partia', width: 30 },
    { header: 'si', width: 30, note: 'Zgjedhjet vendore 2015, zgjedhjet e pjesshme 2022, kryetar në detyrë…' },
    { header: 'shënimi', width: 50, wrap: true },
    ...SRC(1),
  ],
  Shërbimet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'njësia', width: 16, info: true },
    { header: 'osm', width: 18, note: 'Id-ja në OpenStreetMap (node/123, way/456), ose lidhja e plotë. Bosh për një shërbim që mungon në OSM: atëherë duhen shtylla dhe koordinatat.' },
    { header: 'shtylla', width: 12, list: 'shtyllat', note: 'Ndryshoje vetëm nëse OSM e ka klasifikuar gabim.' },
    { header: 'emri', width: 32, note: 'Emri nga OSM. Ndryshoje nëse është gabim ose mungon.' },
    { header: 'koordinatat', width: 20, text: true, note: 'Gjerësia, gjatësia (41.32750, 19.81870), si i kopjon nga Google Maps. Ndryshoji nëse vendi është gabim.' },
    { header: 'gjendja', width: 15, list: 'gjendjet', note: 'Bosh ose funksionon: ekziston dhe është i hapur. nuk funksionon: i mbyllur, i braktisur ose i papërdorshëm (nuk llogaritet si akses, mbetet në hartë). nuk ekziston: gabim në OSM (hiqet nga gjithçka).' },
    { header: 'cilësia', width: 11, list: 'cilësitë', note: 'Vlerësimi i ekipit në terren: e mirë, mesatare, e dobët. Bosh: pa vlerësim.' },
    { header: 'shënimi', width: 50, wrap: true, note: 'Çfarë është mirë ose keq: pa ngrohje, i mbipopulluar, pajisje të prishura… Shfaqet në hartë.' },
    { header: 'kontrolluar', width: 12, text: true, note: 'Data e kontrollit: VVVV-MM-DD.' },
    ...SRC(1),
  ],
} satisfies Record<string, Col[]>;
type SheetName = keyof typeof sheets;
const names = Object.keys(sheets) as SheetName[];

const host = (url: string) => { try { return new URL(url).hostname; } catch { return url; } };
const key = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(info\)/, '').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------------------------------------------- sources

/** A tab as rows of cells, the first row its headers. */
type Table = string[][];

async function fromGoogle(): Promise<Record<SheetName, Table>> {
  const missing = names.filter((n) => !TABS[n]);
  if (!SHEET_ID || missing.length) {
    throw new Error(`Set the Google Sheet in scripts/editorial.ts: ${!SHEET_ID ? 'EDITORIAL_SHEET_ID, ' : ''}`
      + `${missing.length ? `the gid of ${missing.join(', ')}` : ''}. Or read a local file with --xlsx <file>.`);
  }
  const tables = await Promise.all(names.map(async (n) => {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${TABS[n]}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'plani-flamingo-editorial-updater' } });
    if (!res.ok) throw new Error(`Could not download the ${n} tab: HTTP ${res.status}`);
    if (res.headers.get('content-type')?.includes('text/html')) {
      throw new Error(`The ${n} tab came back as a web page: share the sheet as "Anyone with the link: Viewer".`);
    }
    return [n, parseCsv(await res.text())] as const;
  }));
  return Object.fromEntries(tables) as Record<SheetName, Table>;
}

async function fromXlsx(file: string): Promise<Record<SheetName, Table>> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const cell = (v: unknown, url: boolean): string => {
    if (v == null) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === 'object') {
      const o = v as Record<string, any>;
      if ('hyperlink' in o) return String(url ? o.hyperlink : o.text ?? o.hyperlink);
      if ('richText' in o) return o.richText.map((t: { text: string }) => t.text).join('');
      if ('result' in o) return cell(o.result, url);
      return 'text' in o ? String(o.text) : '';
    }
    return String(v);
  };
  return Object.fromEntries(names.map((n) => {
    const ws = wb.getWorksheet(n);
    if (!ws) throw new Error(`${file} has no ${n} tab.`);
    const table: Table = [];
    ws.eachRow({ includeEmpty: true }, (row, r) => {
      const headers = table[0] ?? [];
      table[r - 1] = Array.from({ length: Math.max(ws.columnCount, 1) }, (_, i) =>
        cell(row.getCell(i + 1).value, r > 1 && /^url/.test(key(headers[i] ?? ''))));
    });
    return [n, Array.from(table, (r) => r ?? [])];
  })) as Record<SheetName, Table>;
}

function parseCsv(text: string): Table {
  const rows: Table = [];
  let row: string[] = [], field = '', quoted = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch !== '\r') field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

// ---------------------------------------------------------------------------------------------------- convert

/** Thrown for one row: the row is skipped with a warning, the rest is kept. */
class RowError extends Error {}

interface Row { n: number; city: CityRef; get: (header: string) => string; fail: (col: string, msg: string) => never }

const warn = (msg: string) => console.warn(process.env.GITHUB_ACTIONS ? `::warning title=Google Sheet::${msg}` : `! ${msg}`);

function convert(tables: Record<SheetName, Table>, cities: CityRef[]) {
  const cityBySlug = new Map(cities.map((c) => [c.slug, c]));
  const out: Record<string, CityEditorial> = {};
  const of = (slug: string) => (out[slug] ??= {});
  let skipped = 0;

  /** Runs `each` on every row of a tab; examples (#) and blank rows are left out, a row that fails is skipped. */
  const forRows = (name: SheetName, each: (r: Row) => void) => {
    const [head = [], ...body] = tables[name];
    const cols = sheets[name] as Col[];
    const at = new Map(head.map((h, i) => [key(h), i]));
    const missing = cols.filter((c) => !c.info && !at.has(key(c.header))).map((c) => c.header);
    if (missing.length) throw new Error(`The ${name} tab is missing the column${missing.length > 1 ? 's' : ''} ${missing.join(', ')}.`);
    body.forEach((cells, i) => {
      const n = i + 2;
      const get = (h: string) => (cells[at.get(key(h)) ?? -1] ?? '').trim();
      const slug = get('qyteti');
      if (slug.startsWith('#') || !cols.some((c) => !c.info && c.header !== 'qyteti' && get(c.header))) return;
      const fail = (col: string, msg: string): never => { throw new RowError(`${col}: ${msg}`); };
      try {
        const city = cityBySlug.get(slug) ?? fail('qyteti', slug ? `"${slug}" nuk është qytet (tirane, durres…).` : 'bosh.');
        each({ n, city, get, fail });
      } catch (e) {
        if (!(e instanceof RowError)) throw e;
        skipped++;
        warn(`${name}, rreshti ${n}, ${e.message} Rreshti nuk u lexua.`);
      }
    });
  };

  const status = (r: Row): Status => {
    const v = r.get('statusi').toLowerCase() || 'draft';
    return statuses[v] ?? r.fail('statusi', `"${v}" duhet draft ose final.`);
  };
  const required = (r: Row, col: string) => r.get(col) || r.fail(col, 'bosh.');
  const slugLike = (r: Row, col: string, v: string) =>
    /^[a-z0-9-]+$/.test(v) ? v : r.fail(col, `"${v}": përdor vetëm shkronja të vogla, shifra dhe vija.`);
  const pillar = (r: Row): PillarKey | undefined => {
    const v = r.get('shtylla');
    if (v && !(pillarKeys as string[]).includes(v)) r.fail('shtylla', `"${v}" nuk është shtyllë (${pillarKeys.join(', ')}).`);
    return (v || undefined) as PillarKey | undefined;
  };
  const url = (r: Row, col: string) => {
    const v = r.get(col);
    if (v && !/^https?:\/\/\S+$/.test(v)) r.fail(col, `"${v}" duhet të jetë një lidhje e plotë që nis me https://`);
    return v;
  };
  /** ISO, or D.M.YYYY as Google writes dates in Albanian. */
  const date = (r: Row, col: string, month = true, year = false) => {
    const v = r.get(col);
    const dm = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    const iso = dm ? `${dm[3]}-${dm[2].padStart(2, '0')}-${dm[1].padStart(2, '0')}` : v;
    const ok = year ? /^\d{4}(-\d{2}(-\d{2})?)?$/ : month ? /^\d{4}-\d{2}(-\d{2})?$/ : /^\d{4}-\d{2}-\d{2}$/;
    if (v && !ok.test(iso)) r.fail(col, `"${v}" duhet VVVV-MM-DD.`);
    return iso;
  };
  const sources = (r: Row, max: number, withDate: boolean): Source[] => {
    const list: Source[] = [];
    for (let i = 1; i <= max; i++) {
      const label = r.get(`burimi ${i}`), u = url(r, `url ${i}`), d = withDate ? date(r, `data ${i}`, false) : '';
      if (!label && !u) continue;
      list.push({ label: label || host(u), url: u, ...(d ? { date: d } : {}) });
    }
    return list;
  };
  const unitOf = (r: Row) => {
    const u = required(r, 'njësia');
    return r.city.units.some((x) => x.slug === u) ? u : r.fail('njësia', `"${u}" nuk është njësi e ${r.city.slug} (shih fletën Njësitë).`);
  };
  const unitEntry = (slug: string, u: string) => ((of(slug).units ??= {})[u] ??= { interventions: [] });
  const candidate = (r: Row, col: string, id: string) =>
    out[r.city.slug]?.candidates?.find((c) => c.id === id) ?? r.fail(col, `"${id}" nuk është në Kandidatët për ${r.city.slug}.`);

  // Programi: a row per pillar replaces the national text; other ids are extra commitments. No title: national text.
  forRows('Programi', (r) => {
    if (!r.get('titulli')) return;
    const id = slugLike(r, 'shtylla', required(r, 'shtylla'));
    const c: Commitment = { status: status(r), title: r.get('titulli'), body: r.get('përshkrimi'), target: required(r, 'objektivi') };
    const ed = of(r.city.slug);
    if ((pillarKeys as string[]).includes(id)) {
      if (ed.program?.[id as PillarKey]) r.fail('shtylla', `"${id}" është dy herë për ${r.city.slug}.`);
      (ed.program ??= {})[id as PillarKey] = c;
    } else {
      if (ed.extra?.some((e) => e.id === id)) r.fail('shtylla', `"${id}" është dy herë për ${r.city.slug}.`);
      (ed.extra ??= []).push({ id, label: required(r, 'etiketa'), ...c });
    }
  });

  forRows('Njësitë', (r) => {
    const u = unitOf(r), note = r.get('shënimi');
    if (note) unitEntry(r.city.slug, u).note = note;
  });

  forRows('Ndërhyrjet', (r) => {
    const u = unitOf(r);
    const i: Intervention = { status: status(r), title: required(r, 'titulli') };
    const body = r.get('përshkrimi'), p = pillar(r), where = r.get('ku'), cost = r.get('kostoja'), when = r.get('kur');
    Object.assign(i, body && { body }, p && { pillar: p }, where && { where }, cost && { cost }, when && { when });
    unitEntry(r.city.slug, u).interventions.push(i);
  });

  forRows('Kandidatët', (r) => {
    const id = slugLike(r, 'id', required(r, 'id'));
    const ed = of(r.city.slug);
    if (ed.candidates?.some((c) => c.id === id)) r.fail('id', `"${id}" është dy herë për ${r.city.slug}.`);
    const side = sides[r.get('krahu').toLowerCase()] ?? r.fail('krahu', `"${r.get('krahu')}" duhet ${Object.keys(sides).join(', ')}.`);
    const running = r.get('kandidimi') as Candidate['running'];
    if (running && !runnings.includes(running)) r.fail('kandidimi', `"${running}" duhet ${runnings.join(', ')}.`);
    const links: Source[] = [1, 2].map((i) => ({ label: r.get(`lidhja ${i}`), url: url(r, `url lidhja ${i}`) })).filter((l) => l.url)
      .map((l) => ({ label: l.label || host(l.url), url: l.url }));
    const c: Candidate = { id, status: status(r), side, name: required(r, 'emri'), role: r.get('roli') };
    const party = r.get('partia'), photo = r.get('foto'), bio = r.get('bio');
    Object.assign(c, party && { party }, running && { running }, photo && { photo }, bio && { bio }, links.length && { links });
    (ed.candidates ??= []).push(c);
  });

  forRows('Karriera', (r) => {
    const c = candidate(r, 'kandidati', required(r, 'kandidati'));
    const src = sources(r, 1, false);
    (c.career ??= []).push({ years: required(r, 'vitet'), role: required(r, 'roli'), ...(src.length ? { sources: src } : {}) });
  });

  forRows('Skandalet', (r) => {
    const d = date(r, 'data', true, true);
    const stage = r.get('faza') as Scandal['stage'];
    if (!stages.includes(stage)) r.fail('faza', `"${stage}" duhet ${stages.join(', ')}.`);
    const people = r.get('personat').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    people.forEach((p) => candidate(r, 'personat', p));
    const src = sources(r, 3, true);
    if (!src.some((s) => s.url)) r.fail('url 1', 'një skandal publikohet vetëm me të paktën një URL burimi.');
    const s = { status: status(r), title: required(r, 'titulli'), date: d || r.fail('data', 'bosh.'), stage, summary: required(r, 'përmbledhja'), sources: src } as Scandal;
    const amount = r.get('shuma'), party = r.get('partia');
    Object.assign(s, amount && { amount }, people.length && { people }, party && { party });
    (of(r.city.slug).scandals ??= []).push(s);
  });

  forRows('Mandatet', (r) => {
    const from = date(r, 'nga', true, true) || r.fail('nga', 'bosh.'), to = date(r, 'deri', true, true);
    const name = r.get('emri'), id = r.get('kandidati'), party = r.get('partia'), how = r.get('si'), note = r.get('shënimi');
    if (!name && !party) r.fail('emri', 'duhet të paktën emri ose partia.');
    const c = id ? candidate(r, 'kandidati', id) : undefined;
    const src = sources(r, 1, false);
    if (!src.some((s) => s.url)) r.fail('url 1', 'një mandat publikohet vetëm me një URL burimi.');
    const m = { from, sources: src } as Mandate;
    Object.assign(m, to && { to }, (name || c?.name) && { name: name || c!.name }, id && { candidate: id }, (party || c?.party) && { party: party || c!.party }, how && { how }, note && { note });
    (of(r.city.slug).mandates ??= []).push(m);
  });

  forRows('Ngjarjet', (r) => {
    const d = date(r, 'data', false) || r.fail('data', 'bosh.');
    const kind = r.get('lloji') as CityEvent['kind'];
    if (!kinds.includes(kind)) r.fail('lloji', `"${kind}" duhet ${kinds.join(', ')}.`);
    const people = r.get('personat').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    people.forEach((p) => candidate(r, 'personat', p));
    const src = sources(r, 2, false);
    if (!src.some((s) => s.url)) r.fail('url 1', 'një ngjarje publikohet vetëm me të paktën një URL burimi.');
    const e = { status: status(r), date: d, kind, title: required(r, 'titulli'), sources: src } as CityEvent;
    const summary = r.get('përmbledhja');
    Object.assign(e, summary && { summary }, people.length && { people });
    (of(r.city.slug).events ??= []).push(e);
  });

  // Shërbimet: only what differs from OpenStreetMap is kept, so a pre-filled row left as it is changes nothing.
  const coords = (r: Row): [number, number] | undefined => {
    const v = r.get('koordinatat');
    if (!v) return undefined;
    const m = v.match(/^\s*(-?\d+(?:[.]\d+)?)\s*[,;]\s*(-?\d+(?:[.]\d+)?)\s*$/) ?? v.match(/^\s*(-?\d+(?:,\d+)?)\s*;\s*(-?\d+(?:,\d+)?)\s*$/);
    const [lat, lon] = m ? [m[1], m[2]].map((x) => Number(x.replace(',', '.'))) : [NaN, NaN];
    if (!(lat > 39 && lat < 43 && lon > 19 && lon < 21.2)) r.fail('koordinatat', `"${v}" duhet gjerësia, gjatësia brenda Shqipërisë (41.32750, 19.81870).`);
    return [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5];
  };
  const seenOsm = new Set<string>();
  forRows('Shërbimet', (r) => {
    const raw = r.get('osm');
    const osm = raw ? (raw.match(/(node|way|relation)\/\d+/)?.[0] ?? r.fail('osm', `"${raw}" duhet node/123, way/456 ose relation/789.`)) : '';
    const sv = key(r.get('gjendja'));
    const state = sv ? stateBySheet.get(sv) ?? r.fail('gjendja', `"${r.get('gjendja')}" duhet ${Object.values(states).map((x) => x.sheet).join(', ')}.`) : 'funksionon';
    const qv = key(r.get('cilësia'));
    const quality = qv ? [...qualityBySheet].find(([k]) => key(k) === qv)?.[1] ?? r.fail('cilësia', `"${r.get('cilësia')}" duhet ${Object.values(qualities).map((x) => x.sheet).join(', ')}.`) : undefined;
    const p = pillar(r), name = r.get('emri'), at = coords(r), note = r.get('shënimi'), checked = date(r, 'kontrolluar', false);
    const src = sources(r, 1, false);
    const e: ServiceEdit = {};
    if (osm) {
      if (seenOsm.has(osm)) r.fail('osm', `"${osm}" është dy herë.`);
      seenOsm.add(osm);
      const base = r.city.services.get(osm) ?? r.fail('osm', `"${osm}" nuk është shërbim në hartën e ${r.city.slug}. Për një shërbim që mungon, lëre bosh.`);
      e.osm = osm;
      if (p && p !== base.p) e.pillar = p;
      if (name && name !== (base.n ?? '')) e.name = name;
      // Moved by more than ~10 m.
      if (at && Math.hypot((at[0] - base.c[0]) * 75000, (at[1] - base.c[1]) * 111000) > 10) e.at = at;
    } else {
      if (state === 'nuk-ekziston') r.fail('gjendja', 'një shërbim që shtohet nuk mund të jetë "nuk ekziston".');
      Object.assign(e, { pillar: p ?? r.fail('shtylla', 'bosh: duhet për një shërbim që mungon në OSM.'), at: at ?? r.fail('koordinatat', 'bosh: duhen për një shërbim që mungon në OSM.') });
      if (name) e.name = name;
    }
    Object.assign(e, state !== 'funksionon' && { state }, quality && { quality }, note && { note }, checked && { checked }, src.length && { sources: src });
    if (osm && Object.keys(e).length === 1) return;
    (of(r.city.slug).services ??= []).push(e);
  });

  return { out, skipped };
}

async function update(file?: string) {
  const [tables, cities] = await Promise.all([file ? fromXlsx(file) : fromGoogle(), loadCities()]);
  const { out, skipped } = convert(tables, cities);
  const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(OUT, `${JSON.stringify(sorted, null, 1)}\n`);
  const count = (f: (e: CityEditorial) => number) => Object.values(out).reduce((s, e) => s + f(e), 0);
  console.log(`Saved ${Object.keys(out).length} cities: ${count((e) => Object.keys(e.program ?? {}).length + (e.extra?.length ?? 0))} commitments, `
    + `${count((e) => Object.values(e.units ?? {}).reduce((s, u) => s + u.interventions.length, 0))} interventions, `
    + `${count((e) => e.candidates?.length ?? 0)} people, ${count((e) => e.mandates?.length ?? 0)} mandates, ${count((e) => e.scandals?.length ?? 0)} scandals, ${count((e) => e.events?.length ?? 0)} events, `
    + `${count((e) => e.services?.length ?? 0)} service edits (${count((e) => e.services?.filter((s) => s.quality).length ?? 0)} rated, ${count((e) => e.services?.filter((s) => !s.osm).length ?? 0)} added)`
    + `${skipped ? `; skipped ${skipped} row${skipped > 1 ? 's' : ''} (see warnings)` : ''}.`);
}

// ---------------------------------------------------------------------------------------------------- template

const PINK = 'FFFFD6EC';
const GREY = 'FFF1F1F4';

async function template() {
  const { default: ExcelJS } = await import('exceljs');
  const cities = await loadCities();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Plani Flamingo';

  const guide = wb.addWorksheet('Udhëzime');
  guide.getColumn(1).width = 120;
  [
    ['Plani Flamingo: përmbajtja editoriale e çdo qyteti', true],
    ['Çdo fletë ka një rresht për çdo gjë (një angazhim, një kandidat, një skandal). Kolona `qyteti` tregon bashkinë (tirane, durres, shkoder…).', false],
    ['Faqja lexon këtë dokument vetë çdo 6 orë. Rreshtat që nuk lexohen (një qytet ose njësi që nuk ekziston, një vlerë e palejuar) anashkalohen dhe shfaqen si paralajmërime te GitHub Actions; pjesa tjetër publikohet.', false],
    ['Mos riemërto fletët dhe kolonat, dhe mos i fshi: skripti ndalon pa ndryshuar asgjë në faqe.', false],
    ['', false],
    ['Rregullat', true],
    ['• Kolonat me ngjyrë gri (info) plotësohen nga të dhënat dhe nuk lexohen. Rreshtat ku `qyteti` nis me # janë shembuj dhe nuk lexohen.', false],
    ['• statusi: draft (shfaqet etiketa "Draft") derisa ekipi të bjerë dakord për tekstin, pastaj final.', false],
    ['• Lidhjet shkruhen të plota si tekst (https://…), jo si hyperlink mbi një fjalë: në eksport ruhet vetëm teksti.', false],
    ['• Datat shkruhen VVVV-MM-DD (2025-03-01).', false],
    ['• Faktet për persona (karriera, skandalet) duhet të kenë burim publik. Një skandal pa asnjë URL nuk publikohet.', false],
    ['• Thuaj çfarë thotë burimi dhe në çfarë faze është: hetimi nuk është dënim.', false],
    ['', false],
    ['Fletët', true],
    ['Programi: 7 angazhimet e çdo qyteti, një rresht për shtyllë, të mbushura me tekstin kombëtar si pikënisje: shkruaje për qytetin. Kolonat "sot" dhe "fillojmë te" tregojnë gjendjen e matur. Një rresht pa titull merr tekstin kombëtar. Për një angazhim përtej 7 shtyllave, shto një rresht me një id të re te `shtylla` dhe emrin te `etiketa`.', false],
    ['Ndërhyrjet: veprime konkrete në një njësi (një kopsht në një truall, një linjë autobusi deri në një fshat).', false],
    ['Njësitë: të gjitha njësitë e çdo qyteti me slug-un e tyre. `shënimi` shfaqet në krye të planit të njësisë.', false],
    ['Kandidatët: kryetari në detyrë dhe të gjithë kandidatët. `id` lidh personin me Karrierën dhe Skandalet.', false],
    ['Karriera: detyrat e mëparshme të një kandidati, një rresht për detyrë, me burim kur nuk është gjë e njohur.', false],
    ['Skandalet: çështje të dokumentuara, deri në 3 burime. `personat`: id-të e kandidatëve që prek, të ndara me presje.', false],
    ['Mandatet: kush e ka drejtuar bashkinë që nga 2015, një rresht për mandat, me partinë. Prej tyre llogaritet edhe "rekordi i partisë" që trashëgon çdo kandidat.', false],
    ['Kandidatët me krahun "ish-kryetar" janë kryetarë ose kandidatë të mëparshëm: nuk shfaqen në garë, por skandalet e tyre i ngarkohen partisë së tyre.', false],
    ['Ngjarjet: zgjedhje dhe zgjedhje të pjesshme, dorëheqje, shkarkime dhe vendime gjykate për ata që qeverisin. Shfaqen bashkë me skandalet në kronologjinë e faqes kryesore. Publikohen vetëm me një URL burimi.', false],
    ['Shërbimet: çdo shërbim në hartë (kopshte, shkolla, shëndet, parqe, lojë, autobus, kulturë), siç e ka OpenStreetMap, një rresht për shërbim. Këtu ekipi korrigjon OSM dhe vlerëson cilësinë:', false],
    ['   • gjendja: bosh ose "funksionon" kur ekziston dhe është i hapur; "nuk funksionon" kur është i mbyllur, i braktisur ose i papërdorshëm (nuk llogaritet më si akses, por mbetet në hartë); "nuk ekziston" kur OSM e ka gabim (hiqet).', false],
    ['   • cilësia: "e mirë", "mesatare" ose "e dobët", nga vizita në terren. Shto në `shënimi` pse (pa ngrohje, i mbipopulluar, pajisje të prishura) dhe datën te `kontrolluar`. Prej saj llogaritet cilësia e shërbimit më të mirë që arrihet në këmbë, krahas pranisë.', false],
    ['   • shtylla, emri, koordinatat: ndryshoji vetëm kur OSM e ka gabim. Një rresht që mbetet si OSM nuk ndryshon asgjë.', false],
    ['   • Për një shërbim që mungon në OSM, shto një rresht me `osm` bosh, me shtyllën, emrin dhe koordinatat (gjerësia, gjatësia). Më mirë akoma: shtoje edhe në OpenStreetMap, që ta shohin të gjithë (shih faqen Kontribuo).', false],
    ['   • Shifrat e aksesit ndryshojnë kur rillogariten të dhënat (npm run data); harta i tregon ndryshimet menjëherë pas publikimit.', false],
    ['', false],
    ['Vlerat e lejuara', true],
    [`shtylla: ${pillarKeys.map((k) => `${k} (${pillars[k].label})`).join(', ')}`, false],
    [`krahu: ${Object.keys(sides).join(', ')} · kandidimi: ${runnings.join(', ')} · faza: ${stages.join(', ')} · lloji: ${kinds.join(', ')}`, false],
    [`gjendja: ${Object.values(states).map((x) => x.sheet).join(', ')} · cilësia: ${Object.values(qualities).map((x) => x.sheet).join(', ')}`, false],
  ].forEach(([text, bold], i) => {
    const c = guide.getCell(i + 1, 1);
    c.value = text as string;
    c.font = { bold: bold as boolean, size: i === 0 ? 16 : 11 };
    c.alignment = { wrapText: true, vertical: 'top' };
  });

  const lists = wb.addWorksheet('Listat', { state: 'hidden' });
  const listValues: Record<string, string[]> = {
    qytetet: cities.map((c) => c.slug).sort(), shtyllat: [...pillarKeys], statuset: Object.keys(statuses),
    krahet: Object.keys(sides), kandidimet: runnings, fazat: stages, llojet: kinds,
    gjendjet: Object.values(states).map((x) => x.sheet), cilësitë: Object.values(qualities).map((x) => x.sheet),
  };
  const listRef: Record<string, string> = {};
  Object.entries(listValues).forEach(([name, values], i) => {
    const col = lists.getColumn(i + 1);
    col.values = [name, ...values];
    listRef[name] = `Listat!$${col.letter}$2:$${col.letter}$${values.length + 1}`;
  });

  const add = (name: SheetName, rows: Record<string, unknown>[], example?: Record<string, unknown>) => {
    const cols: Col[] = sheets[name];
    const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1, xSplit: 1 }] });
    ws.columns = cols.map((c) => ({ header: c.info ? `${c.header} (info)` : c.header, key: key(c.header), width: c.width }));
    cols.forEach((c, i) => {
      const h = ws.getRow(1).getCell(i + 1);
      h.font = { bold: true };
      h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.info ? GREY : PINK } };
      if (c.note) h.note = c.note;
      const col = ws.getColumn(i + 1);
      col.alignment = { vertical: 'top', wrapText: !!c.wrap };
      if (c.text) col.numFmt = '@';
    });
    if (example) ws.addRow(example).font = { italic: true, color: { argb: 'FF8A8A99' } };
    rows.forEach((row) => ws.addRow(row));
    cols.forEach((c, i) => {
      const letter = ws.getColumn(i + 1).letter;
      if (c.info) for (let r = 2; r <= ws.rowCount; r++) ws.getCell(`${letter}${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREY } };
      if (c.list) (ws as any).dataValidations.add(`${letter}2:${letter}${Math.max(5000, ws.rowCount + 2000)}`, {
        type: 'list', allowBlank: true, formulae: [listRef[c.list]], showErrorMessage: true, errorStyle: 'warning',
        error: 'Vlerat e lejuara janë në fletën Udhëzime.',
      });
    });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } };
  };

  const startWith = (c: CityRef, k: PillarKey) =>
    [...c.units].filter((u) => u.homes >= 50).sort((a, b) => a.access[k] - b.access[k]).slice(0, 3).map((u) => u.name).join(', ');

  add('Programi', cities.flatMap((c) => pillarKeys.map((k) => ({
    qyteti: c.slug, shtylla: k, statusi: 'draft', titulli: national[k].title, pershkrimi: national[k].body, objektivi: national[k].target,
    sot: `${Math.round(c.access[k])}%`, 'fillojme te': c.units.length > 1 ? startWith(c, k) : '',
  }))), { qyteti: '# shembull', shtylla: 'uji', etiketa: 'Uji', statusi: 'draft', titulli: 'Ujë 24 orë në çdo lagje', pershkrimi: 'Një angazhim përtej 7 shtyllave.', objektivi: '95% e banesave me ujë 24 orë.' });
  add('Ndërhyrjet', [], { qyteti: '# shembull', njesia: 'kashar', statusi: 'draft', titulli: 'Kopsht i ri në Yzberisht', shtylla: 'kopshte', ku: 'Trualli i ish-ndërmarrjes bujqësore', kostoja: '1.2 mln €', kur: '2028' });
  add('Njësitë', cities.flatMap((c) => [...c.units].sort((a, b) => a.name.localeCompare(b.name, 'sq')).map((u) => ({ qyteti: c.slug, njesia: u.slug, emri: u.name }))));
  const cityName = new Map(cities.map((c) => [c.slug, c.name]));
  const links = (list?: { label: string; url: string }[]) =>
    Object.fromEntries((list ?? []).slice(0, 2).flatMap((l, i) => [[`lidhja ${i + 1}`, l.label], [`url lidhja ${i + 1}`, l.url]]));
  add('Kandidatët', [
    ...mayors.map((m) => ({ qyteti: m.city, id: m.id, statusi: 'draft', krahu: 'në detyrë', emri: m.name, partia: m.party, roli: 'Në krye të bashkisë', bio: m.bio, ...links(m.links) })),
    ...formers.map((f) => ({ qyteti: f.city, id: f.id, statusi: 'draft', krahu: 'ish-kryetar', emri: f.name, partia: f.party, roli: f.role, bio: f.bio })),
  ], { qyteti: '# shembull', id: 'kryetari', statusi: 'draft', krahu: 'në detyrë', emri: 'Emër Mbiemër', partia: 'Partia', roli: 'Kryetar i Bashkisë', kandidimi: 'i-mundshëm', bio: 'Dy-tri fjali.', 'lidhja 1': 'Faqja zyrtare', 'url lidhja 1': 'https://…' });
  add('Karriera', [
    ...mayors.map((m) => ({ qyteti: m.city, kandidati: m.id, vitet: m.since, roli: `Në krye të Bashkisë ${cityName.get(m.city)}, pas ${m.how}`, 'burimi 1': m.source.label, 'url 1': m.source.url })),
    ...seedMandates.filter((m) => m.candidate && formers.some((f) => f.city === m.city && f.id === m.candidate)).map((m) => ({
      qyteti: m.city, kandidati: m.candidate, vitet: `${m.from}–${m.to ?? ''}`, roli: `Në krye të Bashkisë ${cityName.get(m.city)}${m.how ? `, pas ${m.how}` : ''}`, 'burimi 1': m.source.label, 'url 1': m.source.url,
    })),
  ], { qyteti: '# shembull', kandidati: 'kryetari', vitet: '2019–', roli: 'Kryetar i Bashkisë', 'burimi 1': 'KQZ', 'url 1': 'https://kqz.gov.al/…' });
  const srcCols = (list: { label: string; url: string; date?: string }[], withDate: boolean) => Object.fromEntries(list.flatMap((x, i) =>
    [[`burimi ${i + 1}`, x.label], [`url ${i + 1}`, x.url], ...(withDate && x.date ? [[`data ${i + 1}`, x.date]] : [])]));
  add('Skandalet', seedScandals.map((x) => ({
    qyteti: x.city, statusi: 'draft', titulli: x.title, data: x.date, faza: x.stage, shuma: x.amount, personat: x.people?.join(', '), partia: x.party,
    permbledhja: x.summary, ...srcCols(x.sources, true),
  })), { qyteti: '# shembull', statusi: 'draft', titulli: 'Titulli i çështjes', data: '2025-03-01', faza: 'hetim', personat: 'kryetari', permbledhja: 'Çfarë thotë burimi.', 'burimi 1': 'Gazeta', 'url 1': 'https://…', 'data 1': '2025-03-02' });
  add('Ngjarjet', seedEvents.map((x) => ({
    qyteti: x.city, statusi: 'draft', data: x.date, lloji: x.kind, titulli: x.title, permbledhja: x.summary, personat: x.people?.join(', '),
    ...srcCols(x.sources, false),
  })), { qyteti: '# shembull', statusi: 'draft', data: '2025-11-09', lloji: 'zgjedhje', titulli: 'Zgjedhje të pjesshme', permbledhja: 'Kush fitoi, me sa vota.', personat: 'kryetari', 'burimi 1': 'KQZ', 'url 1': 'https://…' });

  add('Mandatet', seedMandates.map((m) => ({
    qyteti: m.city, nga: m.from, deri: m.to, emri: m.name, kandidati: m.candidate, partia: m.party, si: m.how, shenimi: m.note, 'burimi 1': m.source.label, 'url 1': m.source.url,
  })), { qyteti: '# shembull', nga: '2015', deri: '2019', emri: 'Emër Mbiemër', kandidati: 'kryetari', partia: 'Partia', si: 'zgjedhjeve vendore të 2015', 'burimi 1': 'KQZ', 'url 1': 'https://…' });

  const pillarOrder = (k: PillarKey) => pillarKeys.indexOf(k);
  const example = new Map(serviceExamples.filter((x) => x.osm).map((x) => [`${x.city}|${x.osm}`, x]));
  const exampleCols = (x?: (typeof serviceExamples)[number]) => (x ? { gjendja: x.state, cilesia: x.quality, shenimi: x.note } : {});
  add('Shërbimet', cities.flatMap((c) => [
    ...[...c.services.values()].map((s) => ({ s, unit: s.u != null ? c.units[s.u]?.name ?? '' : '' }))
      .sort((a, b) => a.unit.localeCompare(b.unit, 'sq') || pillarOrder(a.s.p) - pillarOrder(b.s.p) || (a.s.n ?? '~').localeCompare(b.s.n ?? '~', 'sq'))
      .map(({ s, unit }) => ({ qyteti: c.slug, njesia: unit, osm: s.o, shtylla: s.p, emri: s.n ?? '', koordinatat: `${s.c[1].toFixed(5)}, ${s.c[0].toFixed(5)}`, ...exampleCols(example.get(`${c.slug}|${s.o}`)) })),
    ...serviceExamples.filter((x) => x.city === c.slug && !x.osm).map((x) => ({ qyteti: c.slug, shtylla: x.pillar, emri: x.name, koordinatat: x.at, ...exampleCols(x) })),
  ]),
  { qyteti: '# shembull', njesia: 'Njësia 5', osm: '', shtylla: 'kopshte', emri: 'Kopshti nr. 12 (mungon në OSM)', koordinatat: '41.32750, 19.81870', gjendja: 'funksionon', cilesia: 'e dobët', shenimi: 'Dy klasa me 40 fëmijë secila, pa ngrohje.', kontrolluar: '2026-12-01' });

  await mkdir(new URL('.cache/', ROOT), { recursive: true });
  await wb.xlsx.writeFile(TEMPLATE);
  console.log(`Wrote ${TEMPLATE}: import it into Google Sheets, then set SHEET_ID and the gid of each tab in scripts/editorial.ts.`);
}

const args = process.argv.slice(2);
const xlsx = args.includes('--xlsx') ? args[args.indexOf('--xlsx') + 1] : undefined;
await (args.includes('--template') ? template() : update(xlsx)).catch((e: Error) => {
  console.error(process.env.GITHUB_ACTIONS ? `::error title=Google Sheet::${e.message}` : e.message);
  process.exit(1);
});
