/**
 * Two workbooks feed the site, on top of the OpenStreetMap index that `npm run data` computes beforehand:
 *
 * 1. The data workbook, written only by the team: one tab per kind of content, one row per item, a `qyteti` column on
 *    every tab. Programi, Ndërhyrjet, Njësitë, Kandidatët, Karriera, Skandalet, Ngjarjet, Mandatet, Premtimet,
 *    Problemet, Shërbimet: the team's own corrections to the services OpenStreetMap has (closed, wrong, rated,
 *    missing; OSM is not copied into it: a row is needed only where something differs), and Vlerësimet: the expert
 *    panel's scores of the recommendations of src/data/politikat/catalogue.ts for each city, and
 *    Pikat vendore: the points of the programme only one city has (Durrës: the floods, the port), each with its sources,
 *    its EU frameworks and the Flamingo principles it serves. Vlerësimet and Pikat vendore are optional while the live
 *    sheet does not have them yet (setup() in the Apps Script adds them): missing, they are read as empty, with a warning.
 *
 * 2. The reports workbook, private, filled by the open forms on /<city>/raporto/ and reviewed by the team. Raportimet:
 *    residents' reports, published on /harta/ once `statusi` is i hapur, në proces or i zgjidhur. Kontributet:
 *    experts' contributions, applied once `shqyrtimi` is "pranuar": a service check overrides OpenStreetMap, a scandal,
 *    event, promise or problem becomes a row of its tab. Columns marked (privat) (names, emails, contacts) never leave it.
 *
 * Both are Google Sheets behind one Apps Script, scripts/apps-script.gs, bound to the data workbook: it creates the
 * reports workbook, takes the forms' POSTs, and answers a GET with every data tab and the reviewed report rows. Its URL
 * is PUBLIC_REPORT_ENDPOINT, the only setting.
 *
 * What wins, per service and per field: OpenStreetMap < accepted contributions (oldest first) < the data workbook.
 * The result is data/editorial/sheets.json, which the site reads and which is committed so changes show in diffs. Rows
 * that cannot be read are skipped with a warning; a missing tab (other than an optional one) or column stops the script, so a broken sheet never
 * empties the site. A GitHub Actions workflow (.github/workflows/update-editorial.yml) runs it every 6 hours and
 * commits the JSON when it changed. Service changes reach the map at the next build and the access figures at the
 * next `npm run data` (scripts/local_elections/osm.py reads them from sheets.json).
 *
 *   node scripts/editorial.ts                         reads both workbooks from PUBLIC_REPORT_ENDPOINT
 *   node scripts/editorial.ts --xlsx data.xlsx --reports raportimet.xlsx
 *                                                     reads local workbooks instead (offline, tests)
 *   node scripts/editorial.ts --template              writes .cache/plani-flamingo.xlsx (the data workbook,
 *                                                     pre-filled for all 61 cities) to import into Google Sheets, and
 *                                                     .cache/raportimet.xlsx (an empty reports workbook, for --reports)
 *
 * Columns marked (info) are filled for reference and ignored. Rows whose `qyteti` starts with # are examples and
 * ignored.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pillarKeys, pillars, type PillarKey } from '../src/data/treguesit/pillars.ts';
import { program as national } from '../src/data/politikat/program.ts';
import { events as seedEvents, formers, mandates as seedMandates, mayors, scandals as seedScandals, serviceExamples } from './editorial-seed.ts';
import { qualities, states, type Quality, type ServiceState } from '../src/data/problemet/quality.ts';
import { reportCategories, reportStatuses, unpublishedSheet, type ReportStatus } from '../src/data/problemet/reports.ts';
import { costLabels, expertiseAreas, expertiseKeys, flamingoKeys, flamingoPrinciples, frameworkKeys, frameworks, mapless, recommendationIds, recommendations, type Competence, type CostBand } from '../src/data/politikat/catalogue.ts';
import { readdir } from 'node:fs/promises';
import type { Assessment, CitizenReport, Candidate, CityEditorial, CityEvent, Commitment, LocalPoint, Mandate, Intervention, Pledge, Problem, Scandal, ServiceEdit, Source, Status } from '../src/editorial/types.ts';

/** The web app of scripts/apps-script.gs (…/macros/s/<id>/exec): the forms POST to it, this script GETs from it. */
const ENDPOINT = process.env.PUBLIC_REPORT_ENDPOINT || '';
const GS = new URL('./apps-script.gs', import.meta.url).pathname;

const ROOT = new URL('../', import.meta.url);
const OUT = new URL('data/editorial/sheets.json', ROOT).pathname;
const TEMPLATE = new URL('.cache/plani-flamingo.xlsx', ROOT).pathname;
const REPORTS_TEMPLATE = new URL('.cache/raportimet.xlsx', ROOT).pathname;

// ---------------------------------------------------------------------------------------------------- vocabularies

const statuses: Record<string, Status> = { draft: 'draft', final: 'final' };
const sides: Record<string, Candidate['side']> = { 'i yni': 'ours', 'në detyrë': 'incumbent', tjetër: 'other', 'ish-kryetar': 'former' };
const runnings: NonNullable<Candidate['running']>[] = ['konfirmuar', 'i-mundshëm', 'nuk-kandidon'];
const stages: Scandal['stage'][] = ['raportim', 'hetim', 'akuzë', 'gjykim', 'vendim', 'mbyllur'];
const kinds: CityEvent['kind'][] = ['zgjedhje', 'dorëheqje', 'shkarkim', 'gjykatë', 'tjetër'];
/** Outcomes of a promise, as written in the sheet (with spaces) and as stored (with dashes). */
const outcomes: Pledge['outcome'][] = ['mbajtur', 'pjesërisht', 'pa-mbajtur', 'në-proces'];
const outcomeSheet = (o: Pledge['outcome']) => o.replace('-', ' ');
const stateBySheet = new Map(Object.entries(states).map(([k, v]) => [v.sheet, k as ServiceState]));
const qualityBySheet = new Map(Object.entries(qualities).map(([k, v]) => [v.sheet, k as Quality]));
const reportStatusBySheet = new Map(Object.entries(reportStatuses).map(([k, v]) => [v.sheet, k as ReportStatus]));
const reportCategoryValues = reportCategories.map((c) => c.value);
/** Expert scores, 1 (not at all) to 5 (fully), and the outcome of a field check of a gap on the map. */
const scores = ['1', '2', '3', '4', '5'];
const fieldChecks: Record<string, NonNullable<Assessment['field']>> = { 'e konfirmuar': 'konfirmuar', 'nuk konfirmohet': 'nuk-konfirmohet' };
/** Who can deliver a local point, as written in the sheet (with spaces) and as stored. */
const competenceSheet: Record<string, Competence> = { vendore: 'vendore', 'e ndarë': 'e-ndarë', qendrore: 'qendrore' };
const costValues = Object.keys(costLabels);

/** Local points written by hand in src/editorial/cities/<slug>.ts, by city: the sheet's rows replace them city by city. */
async function handWrittenLocal(): Promise<Map<string, LocalPoint[]>> {
  const dir = new URL('src/editorial/cities/', ROOT);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.ts'));
  const all = await Promise.all(files.map(async (f) => [f.replace(/\.ts$/, ''), (await import(new URL(f, dir).href)).default as CityEditorial] as const));
  return new Map(all.filter(([, e]) => e.local?.length).map(([slug, e]) => [slug, e.local!]));
}

/** A service as OpenStreetMap has it, from public/data/cities/<slug>.json: pillar, name, [lon, lat], OSM id, unit position. */
interface OsmService { p: PillarKey; n?: string; c: [number, number]; o: string; u?: number }
interface CityRef {
  slug: string; name: string; access: Record<PillarKey, number>;
  units: { slug: string; name: string; homes: number; access: Record<PillarKey, number> }[];
  services: Map<string, OsmService>;
}

async function loadCities(): Promise<CityRef[]> {
  const nat = JSON.parse(await readFile(new URL('data/generated/national.json', ROOT), 'utf8'));
  return Promise.all(nat.cities.map(async (c: { slug: string }) => {
    const d = JSON.parse(await readFile(new URL(`data/generated/cities/${c.slug}.json`, ROOT), 'utf8'));
    const m = JSON.parse(await readFile(new URL(`public/data/cities/${c.slug}.json`, ROOT), 'utf8'));
    const services = new Map((m.services as OsmService[]).map((s) => [s.o, s]));
    return { slug: d.city.slug, name: d.city.name, access: d.city.access, units: d.units, services };
  }));
}

// ---------------------------------------------------------------------------------------------------- tabs

/** `text`: kept as plain text in the sheet, so Google does not turn dates and years into its own formats. */
/** `private`: in the reports workbook only, never served by scripts/apps-script.gs nor read here (names, contacts). */
/** `late`: a column added after the live sheet was set up; while setup() has not added it, it is read as empty, with a warning. */
interface Col { header: string; width: number; info?: boolean; private?: boolean; late?: boolean; list?: string; wrap?: boolean; text?: boolean; note?: string }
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
  Premtimet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'kandidati', width: 14, note: 'id-ja nga Kandidatët e atij që e dha premtimin (edhe një ish-kryetar).' },
    { header: 'titulli', width: 38, wrap: true, note: 'Premtimi, me fjalët e tij ose sa më afër tyre.' },
    { header: 'dhënë', width: 16, text: true, note: 'Kur dhe ku: Fushata 2023, Buxheti 2024, Programi i mandatit…' },
    { header: 'rezultati', width: 12, list: 'rezultatet', note: 'mbajtur, pjesërisht, pa mbajtur ose në proces, sipas burimeve.' },
    { header: 'përmbledhja', width: 70, wrap: true, note: 'Çfarë u premtua dhe çfarë u bë, me shifra kur ka.' },
    ...SRC(1, true), ...SRC(2, true),
  ],
  Problemet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'titulli', width: 38, wrap: true },
    { header: 'përshkrimi', width: 70, wrap: true, note: 'Problemi siç e dokumentojnë burimet ose ekspertët: kë prek, sa, që kur.' },
    { header: 'njësitë', width: 20, note: 'Slug-et e njësive, të ndara me presje (si në fletën Njësitë). Bosh: gjithë bashkia.' },
    { header: 'shtylla', width: 12, list: 'shtyllat', note: 'Nëse lidhet me një nga 7 shtyllat.' },
    ...SRC(1), ...SRC(2),
  ],
  Shërbimet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'njësia', width: 16, info: true },
    { header: 'osm', width: 18, note: 'Id-ja në OpenStreetMap (node/123, way/456), ose lidhja e plotë: e gjen te shërbimi në /harta/. Bosh për një shërbim që mungon në OSM: atëherë duhen shtylla dhe koordinatat.' },
    { header: 'shtylla', width: 12, list: 'shtyllat', note: 'Bosh: si në OSM. Shkruaje vetëm nëse OSM e ka klasifikuar gabim.' },
    { header: 'emri', width: 32, note: 'Bosh: si në OSM. Shkruaje nëse është gabim ose mungon.' },
    { header: 'koordinatat', width: 20, text: true, note: 'Gjerësia, gjatësia (41.32750, 19.81870), si i kopjon nga Google Maps. Bosh: si në OSM. Shkruaji nëse vendi është gabim.' },
    { header: 'gjendja', width: 15, list: 'gjendjet', note: 'Bosh ose funksionon: ekziston dhe është i hapur. nuk funksionon: i mbyllur, i braktisur ose i papërdorshëm (nuk llogaritet si akses, mbetet në hartë). nuk ekziston: gabim në OSM (hiqet nga gjithçka).' },
    { header: 'cilësia', width: 11, list: 'cilësitë', note: 'Vlerësimi i ekipit në terren: e mirë, mesatare, e dobët. Bosh: pa vlerësim.' },
    { header: 'shënimi', width: 50, wrap: true, note: 'Çfarë është mirë ose keq: pa ngrohje, i mbipopulluar, pajisje të prishura… Shfaqet në hartë.' },
    { header: 'kontrolluar', width: 12, text: true, note: 'Data e kontrollit: VVVV-MM-DD.' },
    ...SRC(1),
  ],
  'Pikat vendore': [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'id', width: 20, note: 'Një fjalë e shkurtër pa hapësira (permbytjet, porti…), e vetme në qytet. Hapet te /<qyteti>/#<id> dhe votohet te /politikat/.' },
    { header: 'statusi', width: 9, list: 'statuset' },
    { header: 'titulli', width: 38, wrap: true, note: 'Pika e programit, si premtim: çfarë do të bëjmë.' },
    { header: 'përshkrimi', width: 70, wrap: true, note: 'Si: hapat, kush, me çfarë fondesh.' },
    { header: 'situata', width: 70, wrap: true, note: 'Gjendja sot, me shifra dhe kush i jep: sa banesa, që kur, çfarë është bërë. Vetëm çfarë thonë burimet.' },
    { header: 'objektivi', width: 40, wrap: true, note: 'Objektivi i matshëm për 2031.' },
    { header: 'njësitë', width: 18, note: 'Slug-et e njësive, të ndara me presje. Bosh: gjithë bashkia.' },
    { header: 'kompetenca', width: 12, list: 'kompetencat', note: 'vendore: e bashkisë. e ndarë: me qeverinë. qendrore: e qeverisë; bashkia mund vetëm të kërkojë dhe të mbikëqyrë.' },
    { header: 'kostoja', width: 9, list: 'kostot', note: `1: ${costLabels[1]}. 2: ${costLabels[2]}. 3: ${costLabels[3]}.` },
    { header: 'muajt', width: 8, text: true, note: 'Muaj nga vendimi te rezultati.' },
    { header: 'kornizat', width: 18, note: 'Kornizat e BE-së ku mbështetet, të paktën një, të ndara me presje (lista në Udhëzime). Pa to pika nuk publikohet.' },
    { header: 'flamingo', width: 18, note: 'Parimet e Flamingos që i shërben, të paktën një, të ndara me presje (lista në Udhëzime). Pa to pika nuk publikohet.' },
    { header: 'ekspertiza', width: 22, late: true, note: 'Çfarë ekspertize duhet për ta gjykuar, të ndara me presje, më e nevojshmja e para (lista në Udhëzime).' },
    ...SRC(1), ...SRC(2), ...SRC(3), ...SRC(4),
  ],
  Vlerësimet: [
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'rekomandimi', width: 22, list: 'rekomandimet', note: 'Id-ja e rekomandimit nga katalogu (lista në Udhëzime dhe në faqen Metodologjia → Katalogu).' },
    { header: 'statusi', width: 9, list: 'statuset', note: 'draft: në shqyrtim nga ekipi, nuk llogaritet. final: hyn në pikët e faqes.' },
    { header: 'vlerësuesi', width: 16, note: 'Kod ose rol (arsim-01, urbanist, mjek-familjeje): JO emër. Kjo fletë lexohet publikisht. Emrat mbahen te ekipi.' },
    { header: 'nevoja', width: 9, list: 'notat', note: 'Sa ka nevojë bashkia për këtë: 1 aspak, 2 pak, 3 mesatarisht, 4 shumë, 5 urgjent.' },
    { header: 'realizueshmëria', width: 14, list: 'notat', note: 'Sa realiste është brenda mandatit 2027–2031 (kompetenca, kostoja, toka, stafi): 1 aspak, 5 plotësisht.' },
    { header: 'verifikimi', width: 15, list: 'verifikimet', note: 'Vetëm kur u kontrollua në terren nëse shërbimi mungon vërtet. "e konfirmuar": mungon. "nuk konfirmohet": ekziston, mungesa ishte e hartës. Bosh: pa kontroll.' },
    { header: 'shënimi', width: 60, wrap: true, note: 'Pse: çfarë u pa, u mat ose u lexua. Shfaqet në faqe.' },
    { header: 'data', width: 12, text: true, note: 'Kur u vlerësua: VVVV-MM-DD.' },
    ...SRC(1),
  ],
} satisfies Record<string, Col[]>;
type SheetName = keyof typeof sheets;
const names = Object.keys(sheets) as SheetName[];
/** Tabs that may be missing from the workbook: read as empty, with a warning, until setup() has added them. */
const optional: readonly SheetName[] = ['Vlerësimet', 'Pikat vendore'];

/**
 * The reports workbook: what the forms send, one row per submission, reviewed by the team. scripts/apps-script.gs
 * writes these columns by header, so they can be moved but not renamed. (privat): never served or published.
 */
const ID: Col = { header: 'id', width: 10, info: true, note: 'Vendoset nga formulari. Raportimi publikohet me këtë id (/harta/#r-<id>).' };
const RECEIVED: Col = { header: 'marrë', width: 18, info: true, text: true, note: 'Kur mbërriti, nga formulari.' };
const reportSheets = {
  Raportimet: [
    ID, RECEIVED,
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'statusi', width: 14, list: 'statuset_raportimeve', note: 'Bosh ose "në shqyrtim": nuk publikohet ende. "i hapur", "në proces", "i zgjidhur": publikohet. "nuk publikohet": spam, sulm personal, i paverifikueshëm.' },
    { header: 'data', width: 12, text: true, note: 'Kur u dërgua: VVVV-MM-DD.' },
    { header: 'forma', width: 9, info: true, note: 'shkurt: formulari i shpejtë (pa kategori: zgjidhi ti). detaje: formulari me detaje.' },
    { header: 'kategoritë', width: 22, note: `Një ose më shumë, të ndara me presje: ${reportCategoryValues.join(', ')}.` },
    { header: 'njësia', width: 16, note: 'Slug-u i njësisë, si në fletën Njësitë. Bosh: gjithë qyteti ose nuk dihet.' },
    { header: 'vendi', width: 24, note: 'Rruga, lagjja ose fshati, me fjalë.' },
    { header: 'koordinatat', width: 20, text: true, note: 'Gjerësia, gjatësia (41.32750, 19.81870), nëse dërguesi e shënoi në hartë.' },
    { header: 'përshkrimi', width: 70, wrap: true, note: 'Teksti siç publikohet: fjalët e dërguesit. Para se ta publikosh, hiq emra, telefona dhe akuza pa bazë ndaj personave.' },
    { header: 'lidhja', width: 26, note: 'Një artikull, foto ose dokument, si lidhje e plotë https://…' },
    { header: 'përgjigjja', width: 50, wrap: true, note: 'Çfarë bëri ekipi ose bashkia: e çuam te plani, u zgjidh më…, bashkia u përgjigj…' },
    { header: 'përditësuar', width: 12, text: true, note: 'Kur ndryshoi statusi ose përgjigjja: VVVV-MM-DD.' },
    { header: 'emri', width: 18, private: true },
    { header: 'kontakti', width: 22, private: true },
    { header: 'ndjekje', width: 9, private: true, note: 'po: dërguesi do të njoftohet kur ndryshon statusi.' },
  ],
  Kontributet: [
    ID, RECEIVED,
    { header: 'qyteti', width: 16, list: 'qytetet' },
    { header: 'shqyrtimi', width: 16, list: 'shqyrtimet', note: 'Bosh ose "në shqyrtim": ende pa kontrolluar. "pranuar": aplikohet vetë në fletën e kolonës `fleta` (Shërbimet mbi OpenStreetMap). "aplikuar me dorë": e kalove vetë te fleta e të dhënave, skripti e lë. "refuzuar": nuk aplikohet.' },
    { header: 'forma', width: 10, info: true, note: 'Çfarë zgjodhi eksperti: shkurt, sherbim, skandal, ngjarje, mandat, premtim, problem, korrigjim.' },
    { header: 'fleta', width: 12, list: 'fletat', note: 'Ku shkon kur pranohet: Shërbimet, Skandalet, Ngjarjet, Premtimet, Problemet. Bosh (kontribut i shkurtër, korrigjim) ose Mandatet: kaloje me dorë.' },
    { header: 'osm', width: 18, note: 'Shërbimet: id-ja në OpenStreetMap. Bosh: një shërbim që mungon (duhen shtylla dhe koordinatat).' },
    { header: 'shtylla', width: 12, list: 'shtyllat' },
    { header: 'emri', width: 26 },
    { header: 'koordinatat', width: 20, text: true },
    { header: 'gjendja', width: 15, list: 'gjendjet' },
    { header: 'cilësia', width: 11, list: 'cilësitë' },
    { header: 'shënimi', width: 40, wrap: true, note: 'Shërbimet: çfarë pa eksperti. Shfaqet në hartë.' },
    { header: 'kontrolluar', width: 12, text: true },
    { header: 'metoda', width: 12, info: true, note: 'vizite, dokument, media, profesionale.' },
    { header: 'titulli', width: 32, wrap: true },
    { header: 'data', width: 12, text: true },
    { header: 'përmbledhja', width: 60, wrap: true, note: 'Skandalet, Ngjarjet, Premtimet: përmbledhja. Problemet: përshkrimi.' },
    { header: 'njësia', width: 16, note: 'Problemet: slug-et e njësive, të ndara me presje.' },
    { header: 'faza', width: 11, list: 'fazat', note: 'Skandalet: plotësoje ti para se ta pranosh.' },
    { header: 'lloji', width: 12, list: 'llojet', note: 'Ngjarjet: plotësoje ti para se ta pranosh.' },
    { header: 'personat', width: 16, note: 'Skandalet, Ngjarjet: id-të nga Kandidatët, nëse ka.' },
    { header: 'kandidati', width: 14, note: 'Premtimet: id-ja nga Kandidatët. Nëse mungon, shtoje te Kandidatët dhe shkruaje këtu.' },
    { header: 'kandidati_emri', width: 18, info: true, note: 'Emri i shkruar nga eksperti kur personi nuk ishte te Kandidatët.' },
    { header: 'dhënë', width: 16, text: true },
    { header: 'rezultati', width: 12, list: 'rezultatet' },
    { header: 'burimi', width: 30, note: 'Lidhja e plotë https://… (bëhet url 1), ose emri i burimit.' },
    { header: 'kontribuuesi', width: 18, private: true },
    { header: 'email', width: 22, private: true },
    { header: 'roli', width: 22, private: true },
    { header: 'fusha', width: 12, private: true },
    { header: 'shënimi i ekipit', width: 30, wrap: true, private: true, note: 'Për ekipin: çfarë u kontrollua, me kë u fol.' },
  ],
} satisfies Record<string, Col[]>;
type ReportSheetName = keyof typeof reportSheets;
const reportNames = Object.keys(reportSheets) as ReportSheetName[];
/** Review values of Kontributet. Only "pranuar" is applied; the others keep a row off the site. */
const reviews = ['në shqyrtim', 'pranuar', 'aplikuar me dorë', 'refuzuar'];
/** The tabs an accepted contribution becomes a row of. Mandatet need more than the form asks: they go by hand. */
const appliedTabs = ['Shërbimet', 'Skandalet', 'Ngjarjet', 'Premtimet', 'Problemet'] as const satisfies readonly SheetName[];

const host = (url: string) => { try { return new URL(url).hostname; } catch { return url; } };
const key = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\((info|privat)\)/, '').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------------------------------------------- sources

/** A tab as rows of cells, the first row its headers. */
type Table = string[][];

/**
 * Both workbooks from the GET of scripts/apps-script.gs: { data: { <tab>: Table }, reports: { Raportimet, Kontributet } },
 * each table an array of rows whose first is its headers. Reports come without the (privat) columns and without rows
 * still under review.
 */
async function fromWeb(): Promise<{ data: Record<SheetName, Table>; reports: Record<ReportSheetName, Table> }> {
  if (!ENDPOINT) {
    throw new Error('Set PUBLIC_REPORT_ENDPOINT to the web app of scripts/apps-script.gs (…/exec), or read local files with --xlsx <file> --reports <file>.');
  }
  const res = await fetch(ENDPOINT, { headers: { 'User-Agent': 'plani-flamingo-editorial-updater' } });
  if (!res.ok) throw new Error(`Could not read the workbooks: HTTP ${res.status}`);
  const body = await res.json().catch(() => null) as { data?: Record<string, Table>; reports?: Record<string, Table> } | null;
  const pick = <N extends string>(from: Record<string, Table> | undefined, list: readonly N[], what: string) => {
    const missing = list.filter((n) => !Array.isArray(from?.[n]) && !(optional as readonly string[]).includes(n));
    if (missing.length) throw new Error(`The ${what} has no ${missing.join(', ')} tab${body ? '' : ' (the web app did not answer JSON: deploy scripts/apps-script.gs)'}.`);
    return Object.fromEntries(list.map((n) => [n, (from?.[n] ?? missingTab(n)).map((r) => r.map((c) => String(c ?? '')))])) as Record<N, Table>;
  };
  return { data: pick(body?.data, names, 'data workbook'), reports: pick(body?.reports, reportNames, 'reports workbook (run setup in the Apps Script)') };
}

/** An optional tab the workbook does not have yet: empty, with a warning. */
const missingTab = (name: string): Table => {
  warn(`The ${name} tab is missing: read as empty. Run setup() in the Apps Script to add it.`);
  return [];
};

async function fromXlsx<N extends string>(file: string, names: readonly N[]): Promise<Record<N, Table>> {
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
    if (!ws && (optional as readonly string[]).includes(n)) return [n, missingTab(n)];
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

// ---------------------------------------------------------------------------------------------------- convert

/** Thrown for one row: the row is skipped with a warning, the rest is kept. */
class RowError extends Error {}

/** `from`: a row of the data workbook, or an accepted contribution of the reports workbook turned into one. */
interface Row { where: string; from: 'data' | 'kontribut'; city: CityRef; get: (header: string) => string; fail: (col: string, msg: string) => never }

/** An accepted contribution, as a row of the tab it belongs to: its cells by key(header). */
interface Extra { where: string; cells: Map<string, string> }

const warn = (msg: string) => console.warn(process.env.GITHUB_ACTIONS ? `::warning title=Google Sheet::${msg}` : `! ${msg}`);

function convert(tables: Record<SheetName, Table>, reports: Record<ReportSheetName, Table>, cities: CityRef[]) {
  const cityBySlug = new Map(cities.map((c) => [c.slug, c]));
  const out: Record<string, CityEditorial> = {};
  const of = (slug: string) => (out[slug] ??= {});
  let skipped = 0;
  const skip = (where: string, msg: string) => { skipped++; warn(`${where}, ${msg} Rreshti nuk u lexua.`); };

  /** Runs `each` on one row; a row that fails is skipped with a warning. */
  const runRow = (where: string, from: Row['from'], get: Row['get'], each: (r: Row) => void) => {
    const slug = get('qyteti');
    const fail = (col: string, msg: string): never => { throw new RowError(`${col}: ${msg}`); };
    try {
      const city = cityBySlug.get(slug) ?? fail('qyteti', slug ? `"${slug}" nuk është qytet (tirane, durres…).` : 'bosh.');
      each({ where, from, city, get, fail });
    } catch (e) {
      if (!(e instanceof RowError)) throw e;
      skip(where, e.message);
    }
  };
  /** The rows of a table with its columns checked; examples (#) and blank rows are left out. */
  const rowsOf = (name: string, table: Table, cols: Col[]) => {
    const [head = [], ...body] = table;
    const at = new Map(head.map((h, i) => [key(h), i]));
    const absent = cols.filter((c) => !c.info && !c.private && !at.has(key(c.header)));
    for (const c of absent.filter((c) => c.late)) warn(`The ${name} tab has no ${c.header} column: read as empty. Run setup() in the Apps Script to add it.`);
    const missing = absent.filter((c) => !c.late).map((c) => c.header);
    if (missing.length) throw new Error(`The ${name} tab is missing the column${missing.length > 1 ? 's' : ''} ${missing.join(', ')}.`);
    return body.map((cells, i) => ({ where: `${name}, rreshti ${i + 2}`, get: (h: string) => (cells[at.get(key(h)) ?? -1] ?? '').trim() }))
      .filter(({ get }) => !get('qyteti').startsWith('#') && cols.some((c) => !c.info && !c.private && c.header !== 'qyteti' && get(c.header)));
  };
  /** Runs `each` on the accepted contributions for a tab, oldest first, then on the tab's own rows, which win. */
  const forRows = (name: SheetName, each: (r: Row) => void) => {
    for (const x of extras[name] ?? []) runRow(x.where, 'kontribut', (h) => x.cells.get(key(h)) ?? '', each);
    if (!tables[name].length && optional.includes(name)) return;
    for (const r of rowsOf(name, tables[name], sheets[name])) runRow(r.where, 'data', r.get, each);
  };

  // Kontributet: an accepted contribution becomes a row of its tab, with the columns the form sent and the team filled.
  const extras: Partial<Record<SheetName, Extra[]>> = {};
  const contributions = rowsOf('Kontributet', reports.Kontributet, reportSheets.Kontributet)
    .filter((r) => key(r.get('shqyrtimi')) === key('pranuar'))
    .sort((a, b) => a.get('marrë').localeCompare(b.get('marrë')));
  for (const r of contributions) {
    const tab = r.get('fleta');
    const target = appliedTabs.find((t) => key(t) === key(tab));
    if (!target) {
      skip(r.where, `fleta: ${tab ? `"${tab}" nuk aplikohet vetë (vetëm ${appliedTabs.join(', ')})` : 'bosh'}. Kaloje me dorë te fleta e të dhënave dhe vendos shqyrtimi "aplikuar me dorë".`);
      continue;
    }
    const cells = new Map<string, string>();
    const set = (h: string, v: string) => { if (v) cells.set(key(h), v); };
    for (const h of ['qyteti', 'osm', 'shtylla', 'emri', 'koordinatat', 'gjendja', 'cilësia', 'shënimi', 'kontrolluar', 'titulli', 'data', 'faza', 'lloji', 'personat', 'kandidati', 'dhënë', 'rezultati']) set(h, r.get(h));
    // Accepted by the team: published as final.
    set('statusi', 'final');
    if (target === 'Problemet') { set('përshkrimi', r.get('përmbledhja')); set('njësitë', r.get('njësia')); }
    else set('përmbledhja', r.get('përmbledhja'));
    const source = r.get('burimi');
    set(/^https?:\/\//.test(source) ? 'url 1' : 'burimi 1', source);
    (extras[target] ??= []).push({ where: `${r.where} (${r.get('id') || 'pa id'}, → ${target})`, cells });
  }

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

  // Pikat vendore: a point of one city's programme. Published only with a source URL, at least one EU framework and
  // at least one Flamingo principle: the gates every point passes.
  const listOf = (r: Row, col: string) => r.get(col).split(/[,;]/).map((x) => x.trim()).filter(Boolean);
  forRows('Pikat vendore', (r) => {
    const id = slugLike(r, 'id', required(r, 'id'));
    if (recommendationIds.includes(id)) r.fail('id', `"${id}" është id e një rekomandimi të katalogut: zgjidh një tjetër.`);
    const ed = of(r.city.slug);
    if (ed.local?.some((p) => p.id === id)) r.fail('id', `"${id}" është dy herë për ${r.city.slug}.`);
    const units = listOf(r, 'njësitë');
    for (const u of units) if (!r.city.units.some((x) => x.slug === u)) r.fail('njësitë', `"${u}" nuk është njësi e ${r.city.slug} (shih fletën Njësitë).`);
    const cv = r.get('kompetenca').toLowerCase();
    const competence = competenceSheet[cv] ?? r.fail('kompetenca', `"${cv}" duhet ${Object.keys(competenceSheet).join(', ')}.`);
    const cost = Number(costValues.includes(r.get('kostoja')) ? r.get('kostoja') : r.fail('kostoja', `"${r.get('kostoja')}" duhet 1, 2 ose 3.`)) as CostBand;
    const months = Number(required(r, 'muajt'));
    if (!Number.isInteger(months) || months < 1 || months > 60) r.fail('muajt', `"${r.get('muajt')}" duhet një numër muajsh, 1–60.`);
    const fw = listOf(r, 'kornizat');
    const badFw = fw.filter((x) => !(frameworkKeys as string[]).includes(x));
    if (badFw.length) r.fail('kornizat', `"${badFw.join(', ')}" nuk janë korniza (${frameworkKeys.join(', ')}).`);
    if (!fw.length) r.fail('kornizat', 'bosh: një pikë pa asnjë kornizë të BE-së nuk publikohet.');
    const fl = listOf(r, 'flamingo').map((x) => x.toLowerCase());
    const badFl = fl.filter((x) => !(flamingoKeys as string[]).includes(x));
    if (badFl.length) r.fail('flamingo', `"${badFl.join(', ')}" nuk janë parime (${flamingoKeys.join(', ')}).`);
    if (!fl.length) r.fail('flamingo', 'bosh: një pikë që nuk i shërben asnjë parimi të Flamingos nuk publikohet.');
    const ex = listOf(r, 'ekspertiza').map((x) => x.toLowerCase());
    const badEx = ex.filter((x) => !(expertiseKeys as string[]).includes(x));
    if (badEx.length) r.fail('ekspertiza', `"${badEx.join(', ')}" nuk janë fusha ekspertize (${expertiseKeys.join(', ')}).`);
    const src = sources(r, 4, false);
    if (!src.some((x) => x.url)) r.fail('url 1', 'një pikë vendore publikohet vetëm me të paktën një URL burimi.');
    const p: LocalPoint = {
      id, status: status(r), title: required(r, 'titulli'), body: required(r, 'përshkrimi'), situation: required(r, 'situata'),
      competence, cost, months,
      frameworks: fw as LocalPoint['frameworks'], flamingo: fl as LocalPoint['flamingo'], sources: src as LocalPoint['sources'],
    };
    const target = r.get('objektivi');
    Object.assign(p, target && { target }, units.length && { units }, ex.length && { expertise: ex as LocalPoint['expertise'] });
    (ed.local ??= []).push(p);
  });

  // Vlerësimet: one expert's scores of one recommendation for one city. A row with only the city and the id is a
  // placeholder and is left out.
  const assessed = new Set<string>();
  forRows('Vlerësimet', (r) => {
    const rec = required(r, 'rekomandimi');
    if (!recommendationIds.includes(rec)) r.fail('rekomandimi', `"${rec}" nuk është në katalog (${recommendationIds.join(', ')}).`);
    const score = (col: string) => {
      const v = r.get(col);
      if (v && !scores.includes(v)) r.fail(col, `"${v}" duhet një notë nga 1 deri në 5.`);
      return v ? Number(v) : undefined;
    };
    const need = score('nevoja'), feasibility = score('realizueshmëria');
    const fv = r.get('verifikimi').toLowerCase();
    const field = fv ? fieldChecks[fv] ?? r.fail('verifikimi', `"${fv}" duhet ${Object.keys(fieldChecks).join(' ose ')}, ose bosh.`) : undefined;
    if (need == null && feasibility == null && !field) return;
    const rc = recommendations.find((x) => x.id === rec)!;
    if (field && (mapless(rc.domain) || rc.need)) r.fail('verifikimi', `"${rec}" nuk mat një mungesë në hartë: lëre bosh.`);
    const by = required(r, 'vlerësuesi');
    // Names must not be published: a capitalised "First Last" is flagged for the team, not dropped (a role can look alike).
    if (/^\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+$/u.test(by)) warn(`${r.where}, vlerësuesi: "${by}" duket si emër. Fleta lexohet publikisht: përdor një kod ose rol.`);
    const id = `${r.city.slug}|${rec}|${by.toLowerCase()}`;
    if (assessed.has(id)) r.fail('vlerësuesi', `"${by}" e ka vlerësuar "${rec}" për ${r.city.slug} në një rresht tjetër.`);
    assessed.add(id);
    const a: Assessment = { status: status(r), rec, by, note: required(r, 'shënimi') };
    const d = date(r, 'data', false), src = sources(r, 1, false);
    Object.assign(a, need != null && { need }, feasibility != null && { feasibility }, field && { field }, d && { date: d }, src.length && { sources: src });
    (of(r.city.slug).assessments ??= []).push(a);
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

  // Premtimet: shown on Kandidatët, only with a source URL.
  forRows('Premtimet', (r) => {
    const by = required(r, 'kandidati');
    candidate(r, 'kandidati', by);
    const ov = key(r.get('rezultati'));
    const outcome = outcomes.find((o) => key(outcomeSheet(o)) === ov || key(o) === ov)
      ?? r.fail('rezultati', `"${r.get('rezultati')}" duhet ${outcomes.map(outcomeSheet).join(', ')}.`);
    const src = sources(r, 2, true);
    if (!src.some((s) => s.url)) r.fail('url 1', 'një premtim publikohet vetëm me të paktën një URL burimi.');
    const pl: Pledge = { status: status(r), by, title: required(r, 'titulli'), made: required(r, 'dhënë'), outcome, summary: required(r, 'përmbledhja'), sources: src as Pledge['sources'] };
    (of(r.city.slug).pledges ??= []).push(pl);
  });

  // Problemet: the documented problems on each city's Situata page.
  forRows('Problemet', (r) => {
    const units = r.get('njësitë').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
    for (const u of units) if (!r.city.units.some((x) => x.slug === u)) r.fail('njësitë', `"${u}" nuk është njësi e ${r.city.slug} (shih fletën Njësitë).`);
    const pr: Problem = { status: status(r), title: required(r, 'titulli'), body: required(r, 'përshkrimi') };
    const p = pillar(r), src = sources(r, 2, false);
    Object.assign(pr, units.length && { units }, p && { pillar: p }, src.length && { sources: src });
    (of(r.city.slug).problems ??= []).push(pr);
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
  /** One edit per service: a contribution and then the data workbook add to it, field by field, the later winning. */
  const byOsm = new Map<string, { e: ServiceEdit; data: boolean }>();
  const sheetWord = (v: string) => key(v.replace(/-/g, ' '));
  forRows('Shërbimet', (r) => {
    const raw = r.get('osm');
    const osm = raw ? (raw.match(/(node|way|relation)\/\d+/)?.[0] ?? r.fail('osm', `"${raw}" duhet node/123, way/456 ose relation/789.`)) : '';
    const sv = sheetWord(r.get('gjendja'));
    const state = sv ? [...stateBySheet].find(([k]) => key(k) === sv)?.[1] ?? r.fail('gjendja', `"${r.get('gjendja')}" duhet ${Object.values(states).map((x) => x.sheet).join(', ')}.`) : 'funksionon';
    const qv = sheetWord(r.get('cilësia'));
    const quality = qv ? [...qualityBySheet].find(([k]) => key(k) === qv)?.[1] ?? r.fail('cilësia', `"${r.get('cilësia')}" duhet ${Object.values(qualities).map((x) => x.sheet).join(', ')}.`) : undefined;
    const p = pillar(r), name = r.get('emri'), at = coords(r), note = r.get('shënimi'), checked = date(r, 'kontrolluar', false);
    const src = sources(r, 1, false);
    const e: ServiceEdit = {};
    if (osm) {
      const prev = byOsm.get(osm);
      if (prev?.data && r.from === 'data') r.fail('osm', `"${osm}" është dy herë.`);
      const base = r.city.services.get(osm) ?? r.fail('osm', `"${osm}" nuk është shërbim në hartën e ${r.city.slug}. Për një shërbim që mungon, lëre bosh.`);
      e.osm = osm;
      if (p && p !== base.p) e.pillar = p;
      if (name && name !== (base.n ?? '')) e.name = name;
      // Moved by more than ~10 m.
      if (at && Math.hypot((at[0] - base.c[0]) * 75000, (at[1] - base.c[1]) * 111000) > 10) e.at = at;
      Object.assign(e, state !== 'funksionon' && { state }, quality && { quality }, note && { note }, checked && { checked }, src.length && { sources: src });
      if (prev) {
        // A state written as "funksionon" undoes an earlier "nuk funksionon"; an empty cell keeps what came before.
        if (sv && state === 'funksionon') delete prev.e.state;
        Object.assign(prev.e, e);
        prev.data ||= r.from === 'data';
        return;
      }
      if (Object.keys(e).length === 1) return;
      byOsm.set(osm, { e, data: r.from === 'data' });
    } else {
      if (state === 'nuk-ekziston') r.fail('gjendja', 'një shërbim që shtohet nuk mund të jetë "nuk ekziston".');
      Object.assign(e, { pillar: p ?? r.fail('shtylla', 'bosh: duhet për një shërbim që mungon në OSM.'), at: at ?? r.fail('koordinatat', 'bosh: duhen për një shërbim që mungon në OSM.') });
      if (name) e.name = name;
      Object.assign(e, state !== 'funksionon' && { state }, quality && { quality }, note && { note }, checked && { checked }, src.length && { sources: src });
    }
    (of(r.city.slug).services ??= []).push(e);
  });

  // Raportimet, from the reports workbook: only what the team has read and set to a public status. The id is the one
  // the form gave it; a row typed in by hand gets one from its city, date and text.
  const hash = (text: string) => {
    let h = 0x811c9dc5;
    for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
    return h.toString(36).padStart(7, '0');
  };
  const reportIds = new Set<string>();
  for (const row of rowsOf('Raportimet', reports.Raportimet, reportSheets.Raportimet)) runRow(row.where, 'data', row.get, (r) => {
    const sv = r.get('statusi').toLowerCase();
    if (!sv || unpublishedSheet.includes(sv)) return;
    const status = reportStatusBySheet.get(sv) ?? r.fail('statusi', `"${sv}" duhet ${[...unpublishedSheet, ...reportStatusBySheet.keys()].join(', ')}.`);
    const d = date(r, 'data', false) || r.get('marrë').slice(0, 10) || r.fail('data', 'bosh.');
    const categories = r.get('kategoritë').split(/[,;]/).map((x) => x.trim().toLowerCase()).filter(Boolean);
    if (!categories.length) r.fail('kategoritë', 'bosh: zgjidh të paktën një para se ta publikosh.');
    const wrong = categories.filter((x) => !reportCategoryValues.includes(x));
    if (wrong.length) r.fail('kategoritë', `"${wrong.join(', ')}" nuk janë kategori (${reportCategoryValues.join(', ')}).`);
    const unit = r.get('njësia');
    if (unit && !r.city.units.some((x) => x.slug === unit)) r.fail('njësia', `"${unit}" nuk është njësi e ${r.city.slug} (shih fletën Njësitë).`);
    const text = required(r, 'përshkrimi');
    const given = r.get('id');
    if (given && !/^[a-z0-9]+$/i.test(given)) r.fail('id', `"${given}": vetëm shkronja dhe shifra.`);
    let id = given.toLowerCase() || hash(`${r.city.slug}|${d}|${text}`);
    if (given && reportIds.has(id)) r.fail('id', `"${given}" është dy herë.`);
    while (reportIds.has(id)) id = hash(`${id}+`);
    reportIds.add(id);
    const e: CitizenReport = { id, status, date: d, categories: [...new Set(categories)], text };
    const place = r.get('vendi'), at = coords(r), link = url(r, 'lidhja'), response = r.get('përgjigjja'), updated = date(r, 'përditësuar', false);
    Object.assign(e, unit && { unit }, place && { place }, at && { at }, link && { link }, response && { response }, updated && { updated });
    (of(r.city.slug).reports ??= []).push(e);
  });

  return { out, skipped, applied: contributions.length };
}

async function update(file?: string, reportsFile?: string) {
  const web = file && reportsFile ? undefined : fromWeb();
  const [tables, reports, cities] = await Promise.all([
    file ? fromXlsx(file, names) : web!.then((w) => w.data),
    reportsFile ? fromXlsx(reportsFile, reportNames) : web!.then((w) => w.reports),
    loadCities(),
  ]);
  const { out, skipped, applied } = convert(tables, reports, cities);
  const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(OUT, `${JSON.stringify(sorted, null, 1)}\n`);
  const count = (f: (e: CityEditorial) => number) => Object.values(out).reduce((s, e) => s + f(e), 0);
  console.log(`Saved ${Object.keys(out).length} cities: ${count((e) => Object.keys(e.program ?? {}).length + (e.extra?.length ?? 0))} commitments, `
    + `${count((e) => Object.values(e.units ?? {}).reduce((s, u) => s + u.interventions.length, 0))} interventions, `
    + `${count((e) => e.candidates?.length ?? 0)} people, ${count((e) => e.mandates?.length ?? 0)} mandates, ${count((e) => e.scandals?.length ?? 0)} scandals, ${count((e) => e.events?.length ?? 0)} events, `
    + `${count((e) => e.pledges?.length ?? 0)} promises, ${count((e) => e.problems?.length ?? 0)} problems, ${count((e) => e.local?.length ?? 0)} local points, `
    + `${count((e) => e.services?.length ?? 0)} service edits (${count((e) => e.services?.filter((s) => s.quality).length ?? 0)} rated, ${count((e) => e.services?.filter((s) => !s.osm).length ?? 0)} added), `
    + `${count((e) => e.assessments?.length ?? 0)} expert assessments (${count((e) => e.assessments?.filter((a) => a.status === 'final').length ?? 0)} final), `
    + `${count((e) => e.reports?.length ?? 0)} published reports, ${applied} accepted contribution${applied === 1 ? '' : 's'}`
    + `${skipped ? `; skipped ${skipped} row${skipped > 1 ? 's' : ''} (see warnings)` : ''}.`);
}

// ---------------------------------------------------------------------------------------------------- template

const PINK = 'FFFFD6EC';
const GREY = 'FFF1F1F4';
/** Private columns of the reports workbook. */
const RED = 'FFFFD9D9';

async function template() {
  const { default: ExcelJS } = await import('exceljs');
  type Workbook = InstanceType<typeof ExcelJS.Workbook>;
  const cities = await loadCities();
  const newBook = () => Object.assign(new ExcelJS.Workbook(), { creator: 'Plani Flamingo' });
  const wb = newBook();

  const writeGuide = (book: Workbook, lines: [string, boolean][]) => {
    const guide = book.addWorksheet('Udhëzime');
    guide.getColumn(1).width = 120;
    lines.forEach(([text, bold], i) => {
      const c = guide.getCell(i + 1, 1);
      c.value = text;
      c.font = { bold, size: i === 0 ? 16 : 11 };
      c.alignment = { wrapText: true, vertical: 'top' };
    });
  };
  const reportStatusValues = [...unpublishedSheet, ...Object.values(reportStatuses).map((x) => x.sheet)];
  writeGuide(wb, [
    ['Plani Flamingo: të dhënat e çdo qyteti', true],
    ['Këtë dokument e shkruan vetëm ekipi. Raportet e banorëve dhe kontributet e ekspertëve nga formularët mbërrijnë në një dokument tjetër, privat (Raportimet), ku ekipi i shqyrton; çfarë pranohet aty aplikohet vetë mbi këto të dhëna.', false],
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
    ['Premtimet: çfarë premtoi një kandidat ose kryetar (në fushatë, në buxhet, në programin e mandatit) dhe çfarë u bë: mbajtur, pjesërisht, pa mbajtur, në proces. `kandidati`: id-ja nga Kandidatët. Shfaqen te Kandidatët, vetëm me një URL burimi.', false],
    ['Problemet: problemet e dokumentuara të qytetit, që shfaqen te Situata. `njësitë`: slug-et e njësive që prek, të ndara me presje; bosh për gjithë bashkinë. Shumë vijnë nga ekspertët te faqja Kontribuo: kontrolloji përpara se t\'i kalosh në final.', false],
    ['Kandidatët me krahun "ish-kryetar" janë kryetarë ose kandidatë të mëparshëm: nuk shfaqen në garë, por skandalet e tyre i ngarkohen partisë së tyre.', false],
    ['Ngjarjet: zgjedhje dhe zgjedhje të pjesshme, dorëheqje, shkarkime dhe vendime gjykate për ata që qeverisin. Shfaqen bashkë me skandalet në kronologjinë e faqes kryesore. Publikohen vetëm me një URL burimi.', false],
    ['Pikat vendore: pikat e programit që i ka vetëm një qytet (në Durrës: përmbytjet, porti), krahas pikave standarde të katalogut që vlejnë për të 61 bashkitë. Një pikë publikohet vetëm me (1) të paktën një URL burimi për situatën, (2) të paktën një kornizë të BE-së dhe (3) të paktën një parim të Flamingos. Shfaqet te Programi i qytetit dhe qytetarët e votojnë te /rekomandimet/.', false],
    ['   • Pikat e shkruara në src/editorial/cities/<qyteti>.ts mbushin këtë fletë në shabllon; kur fleta ka rreshta për një qytet, ato zëvendësojnë skedarin.', false],
    ['Vlerësimet: paneli i ekspertëve vlerëson rekomandimet e katalogut për çdo bashki, një rresht për vlerësues dhe rekomandim. Nga këto llogaritet pjesa e ekspertëve te prioriteti dhe realizueshmëria në faqen e programit (mesorja e notave, me shpërndarjen dhe mospajtimin të publikuar). Vetëm rreshtat "final" llogariten: "draft" do të thotë që ekipi nuk e ka kontrolluar ende.', false],
    ['   • nevoja dhe realizueshmëria: nota 1–5. Mjafton njëra. verifikimi: vetëm pas kontrollit në terren të një mungese në hartë ("e konfirmuar" ose "nuk konfirmohet").', false],
    ['   • vlerësuesi: kod ose rol, JO emër: kjo fletë lexohet publikisht. shënimi është i detyrueshëm dhe shfaqet në faqe: shkruaj çfarë pe ose mate, jo vetëm mendimin.', false],
    ['   • Ekspertët deklarojnë te ekipi rolin dhe konfliktin e mundshëm të interesit para se rreshti të kalojë në final.', false],
    ['Shërbimet: korrigjimet e ekipit mbi shërbimet në hartë (kopshte, shkolla, shëndet, parqe, lojë, autobus, kulturë). Harta dhe indeksi nisin nga OpenStreetMap; këtu shtohet një rresht vetëm për një shërbim ku diçka ndryshon. Id-ja `osm` gjendet te shërbimi në /harta/. Kontributet e pranuara të ekspertëve aplikohen para këtyre rreshtave: kur të dy flasin për të njëjtin shërbim, fjala e fundit është e kësaj flete.', false],
    ['   • gjendja: bosh ose "funksionon" kur ekziston dhe është i hapur; "nuk funksionon" kur është i mbyllur, i braktisur ose i papërdorshëm (nuk llogaritet më si akses, por mbetet në hartë); "nuk ekziston" kur OSM e ka gabim (hiqet).', false],
    ['   • cilësia: "e mirë", "mesatare" ose "e dobët", nga vizita në terren. Shto në `shënimi` pse (pa ngrohje, i mbipopulluar, pajisje të prishura) dhe datën te `kontrolluar`. Prej saj llogaritet cilësia e shërbimit më të mirë që arrihet në këmbë, krahas pranisë.', false],
    ['   • shtylla, emri, koordinatat: lëri bosh kur OSM i ka mirë. Një qelizë bosh nuk ndryshon asgjë; "funksionon" te gjendja e kthen një shërbim që një kontribut e kishte shënuar të mbyllur.', false],
    ['   • Për një shërbim që mungon në OSM, shto një rresht me `osm` bosh, me shtyllën, emrin dhe koordinatat (gjerësia, gjatësia). Më mirë akoma: shtoje edhe në OpenStreetMap, që ta shohin të gjithë (shih faqen Kontribuo).', false],
    ['   • Shifrat e aksesit ndryshojnë kur rillogariten të dhënat (npm run data); harta i tregon ndryshimet menjëherë pas publikimit.', false],
    ['', false],
    ['Vlerat e lejuara', true],
    [`shtylla: ${pillarKeys.map((k) => `${k} (${pillars[k].label})`).join(', ')}`, false],
    [`krahu: ${Object.keys(sides).join(', ')} · kandidimi: ${runnings.join(', ')} · faza: ${stages.join(', ')} · lloji: ${kinds.join(', ')} · rezultati: ${outcomes.map(outcomeSheet).join(', ')}`, false],
    [`gjendja: ${Object.values(states).map((x) => x.sheet).join(', ')} · cilësia: ${Object.values(qualities).map((x) => x.sheet).join(', ')}`, false],
    [`nevoja, realizueshmëria: ${scores.join(', ')} · verifikimi: ${Object.keys(fieldChecks).join(', ')}`, false],
    [`Pikat vendore, kompetenca: ${Object.keys(competenceSheet).join(', ')} · kostoja: ${costValues.map((k) => `${k} (${costLabels[Number(k) as CostBand]})`).join(', ')}`, false],
    [`Pikat vendore, kornizat: ${frameworkKeys.map((k) => `${k} (${frameworks[k].short})`).join(', ')}`, false],
    [`Pikat vendore, flamingo: ${flamingoKeys.map((k) => `${k} (${flamingoPrinciples[k].label})`).join(', ')}`, false],
    [`Pikat vendore, ekspertiza: ${expertiseKeys.map((k) => `${k} (${expertiseAreas[k]})`).join(', ')}`, false],
    ['', false],
    ['Katalogu i rekomandimeve (kolona `rekomandimi` te Vlerësimet)', true],
    ...recommendations.map((x): [string, boolean] => [`${x.id}: ${x.title} (${mapless(x.domain) ? x.domain : pillars[x.domain].label}${x.scope === 'all' ? '' : x.scope === 'rural' ? ', njësitë rurale' : ', qyteti'})`, false]),
  ]);

  const listValues: Record<string, string[]> = {
    qytetet: cities.map((c) => c.slug).sort(), shtyllat: [...pillarKeys], statuset: Object.keys(statuses),
    krahet: Object.keys(sides), kandidimet: runnings, fazat: stages, llojet: kinds, rezultatet: outcomes.map(outcomeSheet),
    gjendjet: Object.values(states).map((x) => x.sheet), cilësitë: Object.values(qualities).map((x) => x.sheet),
    statuset_raportimeve: reportStatusValues, shqyrtimet: reviews, fletat: [...appliedTabs, 'Mandatet'],
    rekomandimet: recommendationIds, notat: scores, verifikimet: Object.keys(fieldChecks),
    kompetencat: Object.keys(competenceSheet), kostot: costValues,
  };
  /** The hidden tab of allowed values, for the dropdowns. Written once per workbook. */
  const listRefs = new Map<Workbook, Record<string, string>>();
  const listsOf = (book: Workbook) => {
    if (listRefs.has(book)) return listRefs.get(book)!;
    const lists = book.addWorksheet('Listat', { state: 'hidden' });
    const ref: Record<string, string> = {};
    Object.entries(listValues).forEach(([name, values], i) => {
      const col = lists.getColumn(i + 1);
      col.values = [name, ...values];
      ref[name] = `Listat!$${col.letter}$2:$${col.letter}$${values.length + 1}`;
    });
    listRefs.set(book, ref);
    return ref;
  };

  const write = (book: Workbook, name: string, cols: Col[], rows: Record<string, unknown>[], example?: Record<string, unknown>) => {
    const listRef = listsOf(book);
    const ws = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1, xSplit: 1 }] });
    ws.columns = cols.map((c) => ({ header: c.info ? `${c.header} (info)` : c.private ? `${c.header} (privat)` : c.header, key: key(c.header), width: c.width }));
    cols.forEach((c, i) => {
      const h = ws.getRow(1).getCell(i + 1);
      h.font = { bold: true };
      h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.info ? GREY : c.private ? RED : PINK } };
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
  const add = (name: SheetName, rows: Record<string, unknown>[], example?: Record<string, unknown>) => write(wb, name, sheets[name], rows, example);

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

  add('Premtimet', [], { qyteti: '# shembull', statusi: 'draft', kandidati: 'kryetari', titulli: '10 kopshte të reja deri në 2027', dhene: 'Fushata 2023', rezultati: 'pjesërisht', permbledhja: '4 nga 10 kopshte u hapën deri në 2026, sipas bashkisë.', 'burimi 1': 'Gazeta', 'url 1': 'https://…', 'data 1': '2026-09-01' });
  add('Problemet', [], { qyteti: '# shembull', statusi: 'draft', titulli: 'Kopshtet e mbipopulluara në periferi', pershkrimi: 'Në Kashar dhe Dajt kopshtet publike pranojnë 40 fëmijë për klasë; lista e pritjes ka mbi 300 emra.', njesite: 'kashar, dajt', shtylla: 'kopshte', 'burimi 1': 'Drejtoria Arsimore', 'url 1': 'https://…' });

  // Shërbimet: OpenStreetMap is the background, not copied in. Only the examples, each on its OSM service.
  const exampleCols = (x: (typeof serviceExamples)[number]) => ({ gjendja: x.state, cilesia: x.quality, shenimi: x.note });
  add('Shërbimet', cities.flatMap((c) => serviceExamples.filter((x) => x.city === c.slug).map((x) => {
    const s = x.osm ? c.services.get(x.osm) : undefined;
    if (x.osm && !s) return undefined;
    return s
      ? { qyteti: c.slug, njesia: s.u != null ? c.units[s.u]?.name ?? '' : '', osm: s.o, ...exampleCols(x) }
      : { qyteti: c.slug, shtylla: x.pillar, emri: x.name, koordinatat: x.at, ...exampleCols(x) };
  }).filter((r) => r !== undefined)),
  { qyteti: '# shembull', njesia: 'Njësia 5', osm: '', shtylla: 'kopshte', emri: 'Kopshti nr. 12 (mungon në OSM)', koordinatat: '41.32750, 19.81870', gjendja: 'funksionon', cilesia: 'e dobët', shenimi: 'Dy klasa me 40 fëmijë secila, pa ngrohje.', kontrolluar: '2026-12-01' });

  const sheetCompetence = (c: Competence) => Object.entries(competenceSheet).find(([, v]) => v === c)![0];
  add('Pikat vendore', [...(await handWrittenLocal())].sort(([a], [b]) => a.localeCompare(b)).flatMap(([slug, list]) => list.map((p) => ({
    qyteti: slug, id: p.id, statusi: p.status, titulli: p.title, pershkrimi: p.body, situata: p.situation, objektivi: p.target,
    njesite: p.units?.join(', '), kompetenca: sheetCompetence(p.competence), kostoja: String(p.cost),
    muajt: String(p.months), kornizat: p.frameworks.join(', '), flamingo: p.flamingo.join(', '), ekspertiza: p.expertise?.join(', '), ...srcCols(p.sources, false),
  }))), {
    qyteti: '# shembull', id: 'ujesjellesi', statusi: 'draft', titulli: 'Ujë 24 orë në çdo lagje', pershkrimi: 'Si: hapat, kush, me çfarë fondesh.',
    situata: 'Sa banesa kanë ujë vetëm me orar sot, sipas UKT-së.', objektivi: '95% e banesave me ujë 24 orë.', kompetenca: 'vendore', kostoja: '2', muajt: '36',
    kornizat: 'coe12, qol', flamingo: 'sherbimet, transparenca', ekspertiza: 'hidraulike, financa', 'burimi 1': 'UKT', 'url 1': 'https://…',
  });
  add('Vlerësimet', [], {
    qyteti: '# shembull', rekomandimi: 'linja-periferike', statusi: 'draft', vleresuesi: 'transport-01', nevoja: '5', realizueshmeria: '3', verifikimi: 'e konfirmuar',
    shenimi: 'Tre fshatra të Zall-Herrit pa asnjë linjë; furgonët private nisen dy herë në ditë. Licencimi i linjës është kompetencë e bashkisë, por rruga nuk lejon autobus të madh.',
    data: '2026-12-10', 'burimi 1': 'Regjistri i linjave të bashkisë', 'url 1': 'https://…',
  });

  // The reports workbook: empty, with its rules. In Google, scripts/apps-script.gs creates it (setup); this copy is for
  // --reports and to read the rules.
  const rb = newBook();
  writeGuide(rb, [
    ['Plani Flamingo: raportimet dhe kontributet', true],
    ['KY DOKUMENT ËSHTË PRIVAT. Mos e ndaj me lidhje publike. Formularët te /<qyteti>/raporto/ shtojnë një rresht për çdo dërgesë; ekipi i lexon dhe vendos çfarë publikohet. Kolonat e kuqe (privat) (emra, email, telefona) nuk dalin kurrë nga ky dokument.', false],
    ['Faqja lexon vetëm rreshtat e shqyrtuar, pa kolonat private, çdo 6 orë. Mos riemërto fletët dhe kolonat: formulari dhe skripti i gjejnë sipas emrit.', false],
    ['', false],
    ['Raportimet: raportet e banorëve, të publikuara në /harta/', true],
    ['• statusi: bosh ose "në shqyrtim" derisa ta lexosh; pastaj "i hapur" (i verifikuar, pret zgjidhje), "në proces" (ekipi ose bashkia po merret me të) ose "i zgjidhur". "nuk publikohet" për spam, sulme personale ose çfarë nuk verifikohet.', false],
    ['• kategoritë: formulari i shpejtë (forma "shkurt") nuk ka kategori: zgjidh të paktën një para se ta publikosh.', false],
    ['• përshkrimi: fjalët e dërguesit, siç publikohen. Hiq të dhënat personale dhe akuzat pa bazë ndaj personave. përgjigjja: çfarë u bë, që banorët ta ndjekin.', false],
    ['• Raportet e banorëve nuk ndryshojnë shifrat. Nëse një raport tregon që një shërbim është mbyllur, verifikoje dhe shkruaje te Shërbimet në dokumentin e të dhënave.', false],
    ['', false],
    ['Kontributet: ekspertët, që ndryshojnë të dhënat', true],
    ['• shqyrtimi: bosh ose "në shqyrtim" derisa ta verifikosh. "pranuar": aplikohet vetë, si rresht i fletës te `fleta`, me statusin final. "aplikuar me dorë": e kalove vetë te dokumenti i të dhënave. "refuzuar": nuk aplikohet.', false],
    ['• Shërbimet: kontrolli i një shërbimi mbivendoset mbi OpenStreetMap (gjendja, cilësia, emri, vendi). Harta ndryshon pas publikimit, shifrat e aksesit kur rillogariten të dhënat. Nëse ekipi ka shkruar vetë të njëjtin shërbim te dokumenti i të dhënave, fjala e fundit është e ekipit.', false],
    ['• Skandalet, Ngjarjet, Premtimet, Problemet: para se ta pranosh, plotëso çfarë kërkon fleta: faza (Skandalet), lloji (Ngjarjet), kandidati (Premtimet, id nga Kandidatët), dhe një burim me URL.', false],
    ['• Kontributi i shkurtër (forma "shkurt"), një korrigjim ose një mandat: zgjidh `fleta` dhe plotëso kolonat, ose kaloje me dorë dhe shëno "aplikuar me dorë".', false],
    ['• Një rresht i pranuar që nuk lexohet anashkalohet dhe shfaqet si paralajmërim te GitHub Actions, me numrin e rreshtit.', false],
    ['', false],
    ['Vlerat e lejuara', true],
    [`Raportimet, statusi: ${reportStatusValues.join(', ')} · kategoritë: ${reportCategoryValues.join(', ')}`, false],
    [`Kontributet, shqyrtimi: ${reviews.join(', ')} · fleta: ${appliedTabs.join(', ')} (Mandatet me dorë)`, false],
  ]);
  write(rb, 'Raportimet', reportSheets.Raportimet, [], {
    id: 'shembull', marre: '2026-12-01T09:12', qyteti: '# shembull', statusi: 'i hapur', data: '2026-12-01', forma: 'detaje', kategorite: 'kopshte, rruget', njesia: 'njesia-5', vendi: 'Rruga e Kavajës, pranë shkollës',
    koordinatat: '41.32750, 19.81870', pershkrimi: 'Kopshti i lagjes është mbyllur që në shtator dhe trotuari deri te shkolla është i zënë nga makinat.',
    pergjigjja: 'E verifikuam në terren më 5 dhjetor. Hyn në Planin27 si ndërhyrje në Njësinë 5.', perditesuar: '2026-12-05', emri: 'Emër Mbiemër', kontakti: '06x xxx xxxx', ndjekje: 'po',
  });
  write(rb, 'Kontributet', reportSheets.Kontributet, [], {
    id: 'shembull', marre: '2026-12-02T17:40', qyteti: '# shembull', shqyrtimi: 'pranuar', forma: 'sherbim', fleta: 'Shërbimet', osm: 'node/123', shtylla: 'kopshte', emri: 'Kopshti nr. 12',
    gjendja: 'nuk funksionon', shenimi: 'I mbyllur për rikonstruksion që në shtator.', kontrolluar: '2026-12-02', metoda: 'vizite',
    kontribuuesi: 'Emër Mbiemër', email: 'emer@shembull.al', roli: 'Mësuese, kopshti nr. 12', fusha: 'arsim', 'shenimi i ekipit': 'E konfirmoi edhe drejtoria.',
  });

  await mkdir(new URL('.cache/', ROOT), { recursive: true });
  await wb.xlsx.writeFile(TEMPLATE);
  await rb.xlsx.writeFile(REPORTS_TEMPLATE);
  await syncAppsScript(listValues);
  console.log(`Wrote ${TEMPLATE}: import it into Google Sheets and paste scripts/apps-script.gs into it (README, Setting up).`);
  console.log(`Wrote ${REPORTS_TEMPLATE}: an empty reports workbook for --reports; in Google, the Apps Script creates it.`);
}

/**
 * Writes the reports workbook's tabs (TABS) and the data tabs added since the sheet was imported (DATA_TABS) into
 * scripts/apps-script.gs, between its GENERATED markers, so the tabs its setup() creates have exactly the columns this
 * script reads, with their dropdowns.
 */
async function syncAppsScript(listValues: Record<string, string[]>) {
  const gsCols = (cols: Col[], cityList: boolean) => cols.map((c) => ({
    h: c.info ? `${c.header} (info)` : c.private ? `${c.header} (privat)` : c.header,
    ...(c.list && (cityList || c.list !== 'qytetet') && { list: listValues[c.list] }), ...(c.note && { note: c.note }), w: c.width,
  }));
  const tabs = Object.fromEntries(reportNames.map((n) => [n, gsCols(reportSheets[n] as Col[], false)]));
  // Data tabs added after the sheet was imported: setup() creates them in the data workbook.
  const dataTabs = Object.fromEntries(optional.map((n) => [n, gsCols(sheets[n] as Col[], true)]));
  const js = (name: string, t: Record<string, unknown[]>) => `var ${name} = {\n${Object.entries(t).map(([n, cols]) =>
    `  ${JSON.stringify(n)}: [\n${cols.map((c) => `    ${JSON.stringify(c)},`).join('\n')}\n  ],`).join('\n')}\n};\n`;
  const code = await readFile(GS, 'utf8');
  const start = '// GENERATED by node scripts/editorial.ts --template: do not edit by hand.\n', end = '// END GENERATED\n';
  const at = code.indexOf(start), to = code.indexOf(end);
  if (at < 0 || to < at) throw new Error(`${GS} has lost its GENERATED markers.`);
  await writeFile(GS, `${code.slice(0, at + start.length)}${js('TABS', tabs)}${js('DATA_TABS', dataTabs)}${code.slice(to)}`);
}

const args = process.argv.slice(2);
const arg = (flag: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
await (args.includes('--template') ? template() : update(arg('--xlsx'), arg('--reports'))).catch((e: Error) => {
  console.error(process.env.GITHUB_ACTIONS ? `::error title=Google Sheet::${e.message}` : e.message);
  process.exit(1);
});
