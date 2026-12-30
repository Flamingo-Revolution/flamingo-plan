/**
 * The profile of a bashki as one Excel file: downloaded from its page (/<city>/profili.xlsx, written by src/pages/[city]/profili.xlsx.ts),
 * changed by anyone, and imported on /fushata/materiale/ ("Importo" in the Shkarko menu), which makes the materials from it.
 *
 * Here: the sheets and columns both sides share, and the reader. It runs in the browser, so it imports no data of the site.
 * Sheets are found by name and columns by their key in the first row, so rows and columns can be moved, sorted, added or removed.
 * What the materials take:
 *   Selection what is shown, by id: the policies in their order, the problem each answers, and the materials of the ZIP
 *   City      emri
 *   Settings  colours, layout, QR, the electoral subject
 *   Policies, Problems   the words of what Selection names
 *   Texts     every other text
 * The rest (Indicators, Reports, Rules, Units, Materials) is there to decide with, and for the page an uploaded file should give one day.
 */
import type { CellValue, Workbook } from 'exceljs';
import { defaultOptions, defaultTexts, pickScheme, defaultScheme, qrTargets, schemeRoles, schemes, textFields, themes, webUrl, type CityFacts, type Options, type Scheme, type SchemeChoice, type TextKey, type Texts } from './kit.ts';

export const FORMAT = 'plani27-profili/2';
/** Key, width, and a note shown on the header. */
export type Column = readonly [key: string, width: number, note?: string];
export interface SheetSpec { about: string; /** Changes here reach the materials. */ used: boolean; cols: readonly Column[] }
const value: readonly Column[] = [['id', 22], ['vlera', 46], ['shpjegimi', 90]];
/** Policies on the programme sheet, and problems on the posters. */
export const MOST = { policies: 10, problems: 3 };
export const sheets = {
  Selection: { used: true, about: 'Çfarë del te materialet, me id: politikat sipas radhës, problemi që zgjidh secila, dhe materialet e ZIP-it. Sa rreshta, aq politika.', cols: [
    ['renditja', 10, 'Radha: 1, 2, 3… Bosh: nuk del. Deri në dhjetë politika.'], ['politika', 30, 'id nga fleta Policies.'], ['titulli_i_politikes', 56, 'Del vetë nga id-ja: mos shkruaj këtu.'],
    ['problemi', 38, 'id nga fleta Problems, ose bosh. Tre të parat me problem dalin në poster, fletëpalosje, story…'], ['teksti_i_problemit', 60, 'Del vetë nga id-ja: mos shkruaj këtu.'],
    ['materiali', 22, 'id nga fleta Materials: çfarë hyn në ZIP. Kjo listë nuk lidhet me rreshtat majtas.'], ['emri_i_materialit', 30, 'Del vetë nga id-ja: mos shkruaj këtu.']] },
  City: { used: true, about: 'Bashkia: emri dhe të dhënat bazë. Te materialet shkon vetëm emri.', cols: value },
  Settings: { used: true, about: 'Subjekti zgjedhor, ngjyrat, rregullimi dhe QR-ja e materialeve.', cols: value },
  Policies: { used: true, about: 'Të gjitha politikat me pikët, më të lartat të parat. Çfarë del te materialet zgjidhet te Selection.', cols: [
    ['id', 28, 'Për një politikë të re: shpik një id të shkurtër dhe shkruaje te Selection.'], ['titulli', 56], ['teksti_i_shkurter', 60, 'Një fjali nën titullin te materialet.'], ['pershkrimi', 70],
    ['fusha', 24], ['pse_ketu', 60], ['synimi', 50, 'Sot → 2031'], ['ku_fillohet', 34], ['kosto', 18], ['grupi', 20, 'Larg synimit, e dokumentuar këtu, për llojin e bashkisë, sipas pikëve, ose bërthamë: në çdo bashki.'],
    ['pike', 8, 'Nga 40: shuma e katër pjesëve, pa votat.'], ['pike_profili', 9], ['pike_treguesit', 9, 'Bosh: nuk kemi shifër.'], ['pike_problemet', 9], ['pike_raportet', 9], ['pike_votat', 9, 'Jashtë shumës. Bosh: askush nuk i numëron grupet.']] },
  Problems: { used: true, about: 'Problemet në shifra, rastet e dokumentuara dhe nevojat e tjera. Çfarë del te materialet zgjidhet te Selection.', cols: [
    ['id', 34, 'Për një problem të ri: shpik një id të shkurtër dhe shkruaje te Selection.'], ['lloji', 12, 'shifër, nevojë, rast ose skandal'], ['shifra', 12, 'Del e madhe te materialet, p.sh. 59%. Mund të jetë bosh.'], ['teksti', 70, 'Fjalia pas shifrës.'], ['politika', 28, 'id e politikës që i përgjigjet (fleta Policies).'],
    ['burimi', 44], ['treguesi', 34, 'id e treguesit (fleta Indicators).'], ['gjendja', 20], ['hollesi', 70], ['url', 40]] },
  Indicators: { used: false, about: 'Çdo tregues i bashkisë pranë mesit të vendit. Kur ndryshon një "vlera", ndrysho edhe fjalinë te Problems: programi të kujton.', cols: [
    ['id', 38], ['treguesi', 52], ['vlera', 13], ['vlera_jone', 13, 'Shifra e Plani27. Mos e ndrysho: tregon çfarë ke ndryshuar te "vlera".'], ['njesia', 24], ['mesi', 13, 'Bashkia në mes të listës.'], ['nevoje_e_forte', 12, 'po: rregullat e quajnë nevojë të fortë.'], ['fusha', 28], ['burimi', 40], ['shenim', 28]] },
  Reports: { used: false, about: 'Studimet dhe raportet për bashkinë, dhe ato për gjithë vendin që mbështesin politikat e programit.', cols: [
    ['id', 30], ['titulli', 60], ['viti', 8], ['institucioni', 36], ['per', 16], ['cfare_thote', 70], ['politikat', 46, 'id të politikave që mbështet'], ['pse', 60], ['e_lexuar', 12], ['url', 44]] },
  Rules: { used: false, about: 'Pse zgjidhet një politikë: treguesi, kufiri ku fillon nevoja, dhe sa është këtu. Vetëm për lexim.', cols: [
    ['politika', 28], ['titulli', 50], ['lloji', 22], ['nevoja', 36], ['treguesi', 36], ['nga', 11, 'Këtu fillon nevoja ose kushti.'], ['plote', 11, 'Këtu është i plotë.'], ['vlera_ketu', 12], ['shkalla_ketu', 12, 'Nga 0 (nuk ka nevojë) në 1 (nevojë e plotë).'], ['pse', 70]] },
  Units: { used: false, about: 'Njësitë administrative: sa përqind e banimit e ka çdo shërbim afër. 0 mund të jetë edhe mungesë te OpenStreetMap.', cols: [['id', 22], ['emri', 26], ['lloji', 10], ['banesa', 10], ['popullsia', 11], ['indeksi', 10]] },
  Texts: { used: true, about: 'Tekstet e tjera të materialeve. Emri, problemet, politikat, burimet dhe përgjegjësia vijnë nga fletët e tjera.', cols: [['id', 18], ['fusha', 32], ['teksti', 80], ['udhezim', 60]] },
  Materials: { used: false, about: 'Të gjitha materialet. Çfarë hyn në ZIP zgjidhet te Selection.', cols: [['id', 22], ['emri', 36], ['madhesia', 40], ['perdorimi', 60]] },
} satisfies Record<string, SheetSpec>;
export type SheetName = keyof typeof sheets;

/** The texts that the other sheets give, left out of Texts. */
export const derived: TextKey[] = ['emri', 'mungesat', 'propozimet', 'politikat', 'burimet', 'pergjegjesia'];
export const yes = (v: boolean) => (v ? 'po' : 'jo');
export const imprintOf = (subject: string) => `Prodhuar nën përgjegjësinë ligjore të ${subject}`;
export const settingRows: { id: string; about: string; standard: string; choices?: string[] }[] = [
  { id: 'subjekti', standard: '', about: 'Subjekti zgjedhor, për rreshtin e detyrueshëm ligjor (Kodi Zgjedhor, neni 79). Bosh: rreshti nuk del, përveç kur pergjegjesia është "po"; atëherë del me kllapa për t’u plotësuar.' },
  { id: 'pergjegjesia', standard: '', choices: ['po', 'jo'], about: 'Rreshti ligjor te materialet. Bosh: del vetëm kur subjekti është plotësuar.' },
  { id: 'ngjyrat', standard: 'flamingo', choices: [...Object.keys(schemes), 'imja'], about: `${Object.entries(schemes).map(([k, s]) => `${k}: ${s.label}`).join('; ')}; imja: katër ngjyrat më poshtë.` },
  ...Object.entries(schemeRoles).map(([k, label]) => ({ id: `ngjyra_${k}`, standard: defaultScheme.own[k as keyof Scheme], about: `${label}, p.sh. #ff69b8. Vlen vetëm me ngjyrat "imja".` })),
  { id: 'rregullimi', standard: defaultOptions.tema, choices: Object.keys(themes), about: Object.entries(themes).map(([k, t]) => `${k}: ${t.label}`).join('; ') },
  { id: 'qr', standard: defaultOptions.qr, choices: Object.keys(qrTargets), about: Object.entries(qrTargets).map(([k, l]) => `${k}: ${l}`).join('; ') },
  { id: 'qr_lidhja', standard: '', about: 'Lidhja, kur qr është "tjeter".' },
  { id: 'prerje', standard: 'jo', choices: ['po', 'jo'], about: 'Shenja prerjeje në PDF.' },
  { id: 'shenim', standard: 'jo', choices: ['po', 'jo'], about: 'Rreshti "Mbështetur nga …" për t’u firmosur me dorë.' },
];
/** The first statement of a description, as short() in adapt.py. */
export const shorten = (s: string) => { const line = s.replace(/^Kudo: /, '').split('. ')[0].split('; ')[0].replace(/\.$/, ''); return line && `${line[0].toUpperCase()}${line.slice(1)}.`; };

// Reading ------------------------------------------------------------------------------------------------------------
const comma = (n: number) => String(Number(n.toFixed(4))).replace('.', ',');
/** A cell as text; a number typed as 62% in Excel is 0.62 with a format, so it needs the format. */
function said(v: CellValue, format = ''): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return format.includes('%') ? `${comma(v * 100)}%` : comma(v);
  if (typeof v === 'boolean') return yes(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((t) => t.text).join('').trim();
    if ('formula' in v || 'sharedFormula' in v) return said((v as { result?: CellValue }).result, format);
    return 'text' in v ? said(v.text as CellValue) : '';
  }
  return v.replace(/\r\n?/g, '\n').trim();
}
type Row = Record<string, string> & { at: string };
const line = (s: string) => s.replace(/\s*\n\s*/g, ' ');

export interface Opened {
  slug: string; texts: Partial<Texts>; scheme: SchemeChoice; settings: Partial<Options>;
  /** Material → in the ZIP; only those the file lists. */
  zip: Record<string, boolean>;
  /** What to look at, with the sheet and the row. */
  warnings: string[];
}
/** The texts and settings a workbook gives the materials. Throws, in Albanian, when it is not a profile of a bashki we know. */
export function readProfile(wb: Workbook, cities: Record<string, CityFacts>): Opened {
  const warnings: string[] = [], warn = (s: string) => { if (!warnings.includes(s)) warnings.push(s); };
  const rowsOf = (name: SheetName, needed: string[]): Row[] => {
    const ws = wb.worksheets.find((w) => w.name.trim().toLowerCase() === name.toLowerCase());
    if (!ws) throw new Error(`Në skedar mungon fleta "${name}".`);
    const keys = new Map<number, string>();
    ws.getRow(1).eachCell((c, i) => keys.set(i, said(c.value).toLowerCase()));
    for (const k of needed) if (![...keys.values()].includes(k)) throw new Error(`Fleta "${name}" nuk ka kolonën "${k}" në rreshtin e parë.`);
    const out: Row[] = [];
    ws.eachRow((r, n) => {
      if (n === 1) return;
      const row: Row = { at: `${name}, rreshti ${n}` };
      let any = false;
      for (const [i, k] of keys) { const c = r.getCell(i); row[k] = said(c.value, c.numFmt); any ||= row[k] !== ''; }
      if (any) out.push(row);
    });
    return out;
  };
  /** The rows with a number in `renditja`, in its order. */
  const ranked = (rows: Row[]) => {
    const seen = new Set<number>();
    return rows.flatMap((r) => {
      if (!r.renditja) return [];
      const n = Number(r.renditja.replace(',', '.'));
      if (!Number.isFinite(n)) { warn(`${r.at}: renditja "${r.renditja}" nuk është numër; rreshti nuk u mor`); return []; }
      if (seen.has(n)) warn(`${r.at}: renditja ${r.renditja} është dy herë; vlen radha e rreshtave`);
      seen.add(n);
      return [{ r, n }];
    }).sort((a, b) => a.n - b.n).map((x) => x.r);
  };

  const city = new Map(rowsOf('City', ['id', 'vlera']).map((r) => [r.id, r.vlera]));
  const format = city.get('formati') ?? '';
  if (format !== FORMAT) throw new Error(format ? `Formati "${format}" i skedarit nuk është ai i tanishmi (${FORMAT}): shkarko një Excel të ri dhe kopjo ndryshimet.` : 'Te fleta City mungon rreshti "formati": skedari nuk është profil bashkie.');
  const slug = city.get('slug') ?? '';
  if (!Object.hasOwn(cities, slug)) throw new Error(`Fleta City: bashkia "${slug}" nuk njihet.`);
  const standard = defaultTexts(cities[slug]), texts: Texts = { ...standard };
  if (city.get('emri')) texts.emri = line(city.get('emri')!); else warn('City: emri është bosh; mbeti yni');

  /** The rows of a data sheet by id. */
  const byId = (name: SheetName, needed: string[]) => {
    const out = new Map<string, Row>();
    for (const r of rowsOf(name, ['id', ...needed])) {
      if (!r.id) { warn(`${r.at}: pa id, prandaj nuk mund të zgjidhet te Selection`); continue; }
      if (out.has(r.id)) warn(`${r.at}: id "${r.id}" është dy herë; vlen rreshti i parë`); else out.set(r.id, r);
    }
    return out;
  };
  const policies = byId('Policies', ['titulli', 'teksti_i_shkurter']), problems = byId('Problems', ['shifra', 'teksti', 'burimi']), materials = byId('Materials', []);
  const selection = rowsOf('Selection', ['renditja', 'politika', 'problemi', 'materiali']);
  const chosen = ranked(selection).map((r) => {
    const policy = policies.get(r.politika), problem = problems.get(r.problemi);
    if (r.politika && !policy?.titulli) warn(`${r.at}: politika "${r.politika}" ${policy ? 'nuk ka titull' : 'nuk është te Policies'}; nuk u mor`);
    if (r.problemi && !problem) warn(`${r.at}: problemi "${r.problemi}" nuk është te Problems; nuk u mor`);
    return { at: r.at, policy: policy?.titulli ? policy : undefined, problem };
  });
  // Two problems can have the same policy: the programme says it once.
  const programme = [...new Set(chosen.flatMap((c) => c.policy ?? []))];
  if (!programme.length) warn('Selection: asnjë politikë e zgjedhur');
  if (programme.length > MOST.policies) warn(`Selection: ${programme.length} politika; te materialet dalin ${MOST.policies} të parat`);
  texts.politikat = programme.slice(0, MOST.policies).map((p) => {
    const title = line(p.titulli).replaceAll('|', ','), body = line(p.teksti_i_shkurter || shorten(p.pershkrimi ?? ''));
    return body ? `${title} | ${body}` : title;
  }).join('\n');

  // The first three with a problem; the two lists pair line by line, so a problem without a policy goes last, not to shift the others.
  const changed = new Set(rowsOf('Indicators', ['id', 'vlera', 'vlera_jone']).filter((r) => r.vlera !== r.vlera_jone).map((r) => r.id));
  const lines = chosen.filter((c) => c.problem && (c.problem.shifra || c.problem.teksti)).slice(0, MOST.problems).map(({ at, policy, problem }) => {
    const r = problem!, said_ = line([r.shifra.replace(/\s+/g, ' '), r.teksti].filter(Boolean).join(' '));
    if (!policy) warn(`${at}: problemi "${r.id}" del pa politikë`);
    if (!r.burimi) warn(`${r.at}: "${r.id}" del te materialet pa burim`);
    if (r.lloji === 'rast' || r.lloji === 'skandal') warn(`${at}: del në materiale një rast me njerëz ose hetim: lexo burimin dhe formulimin para se ta printosh`);
    if (changed.has(r.treguesi) && standard.mungesat.split('\n').includes(said_)) warn(`${r.at}: treguesi "${r.treguesi}" ndryshoi te Indicators, por fjalia ka ende shifrën e vjetër`);
    return { problem: said_, policy: policy ? line(policy.titulli) : '', source: line(r.burimi) };
  }).sort((a, b) => Number(!a.policy) - Number(!b.policy));
  texts.mungesat = lines.map((l) => l.problem).join('\n');
  texts.propozimet = lines.map((l) => l.policy).filter(Boolean).join('\n');
  texts.burimet = [...new Set(lines.flatMap((l) => l.source.split(';')).map((s) => s.trim()).filter(Boolean))].join('; ');
  if (!lines.length) warn('Selection: asnjë problem i zgjedhur; posterat dalin pa shifra');

  for (const r of rowsOf('Texts', ['id', 'teksti'])) {
    if (!Object.hasOwn(textFields, r.id)) { warn(`${r.at}: teksti "${r.id}" nuk njihet`); continue; }
    if (derived.includes(r.id as TextKey)) { warn(`${r.at}: "${r.id}" merret nga fletët e tjera; ky rresht nuk u përdor`); continue; }
    texts[r.id as TextKey] = r.teksti;
  }

  const set = new Map<string, string>();
  for (const r of rowsOf('Settings', ['id', 'vlera'])) {
    const known = settingRows.find((s) => s.id === r.id);
    if (!known) { warn(`${r.at}: "${r.id}" nuk njihet`); continue; }
    const v = known.choices ? r.vlera.toLowerCase() : r.vlera;
    if (v && known.choices && !known.choices.includes(v)) { warn(`${r.at}: "${r.vlera}" nuk është ndër ${known.choices.join(', ')}; mbeti ${known.standard}`); continue; }
    set.set(r.id, v);
  }
  const get = (id: string) => set.get(id) || settingRows.find((s) => s.id === id)!.standard;
  if (get('subjekti')) texts.pergjegjesia = imprintOf(line(get('subjekti')));
  const own = pickScheme(defaultScheme.own);
  for (const k of Object.keys(own) as (keyof Scheme)[]) {
    const v = get(`ngjyra_${k}`);
    if (/^#[0-9a-f]{6}$/i.test(v)) own[k] = v.toLowerCase(); else warn(`Settings: ngjyra_${k} "${v}" duhet të jetë si #ff69b8`);
  }
  if (get('qr') === 'tjeter' && !webUrl(get('qr_lidhja'))) warn('Settings: qr është "tjeter", por qr_lidhja nuk është lidhje; QR të çon te faqja e bashkisë');
  // The QR code leads to the city's page, which shows the site's policies, not those of this file. Their order does not matter: the page has its own.
  const toPage = get('qr') === 'faqja' || (get('qr') === 'tjeter' && !webUrl(get('qr_lidhja')));
  const shownHere = programme.slice(0, MOST.policies).map((p) => line(p.titulli)), onPage = cities[slug].policies.map((p) => p.title);
  const added = shownHere.filter((t) => !onPage.includes(t)), missing = onPage.filter((t) => !shownHere.includes(t));
  if (toPage && (added.length || missing.length)) {
    const list = (ts: string[]) => ts.map((t) => `“${t}”`).join(', ');
    warnings.unshift(`QR-ja të çon te faqja e bashkisë, që tregon politika të tjera nga ky Excel.${added.length ? ` Vetëm te materialet: ${list(added)}.` : ''}${missing.length ? ` Vetëm te faqja: ${list(missing)}.` : ''} Ndrysho QR-në te menuja QR ose te fleta Settings, ose afroji politikat me ato të faqes.`);
  }

  const inZip = new Set<string>();
  for (const r of selection) if (r.materiali) { if (materials.has(r.materiali)) inZip.add(r.materiali); else warn(`${r.at}: materiali "${r.materiali}" nuk është te Materials`); }
  const zip = Object.fromEntries([...materials.keys()].map((id) => [id, inZip.has(id)]));
  return {
    slug, warnings, zip, scheme: { key: get('ngjyrat') as SchemeChoice['key'], own },
    settings: { tema: get('rregullimi') as Options['tema'], qr: get('qr') as Options['qr'], qrUrl: get('qr_lidhja'), prerje: get('prerje') === 'po', shenim: get('shenim') === 'po', pergjegjesia: get('pergjegjesia') ? get('pergjegjesia') === 'po' : get('subjekti') !== '' },
    // Only what differs from the standard texts, as the editor keeps them.
    texts: Object.fromEntries(Object.entries(texts).filter(([k, v]) => v !== standard[k as TextKey])),
  };
}
