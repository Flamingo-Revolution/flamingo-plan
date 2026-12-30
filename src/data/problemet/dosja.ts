/**
 * The documented cases, for /problemet/ and its map: those of Flamingo Dossier (dosje.csv, lidhje.csv, copied from that
 * repository) and the local ones collected for this site from KLSH audits, the Ombudsman and news of the courts and of residents' complaints (dosje-vendore.csv).
 * Left out: the slogans of posters (`source-claim`, not verified) and cases without a single linked source, as everywhere on
 * the site. A place missing from `bashkiaOf` or a wrong value stops the build.
 */
import casesCsv from '../../../data/sources/dosja/dosje.csv?raw';
import localCsv from '../../../data/sources/dosja/dosje-vendore.csv?raw';
import linksCsv from '../../../data/sources/dosja/lidhje.csv?raw';
import { cities, newMapCities, type City } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import { mergedInto, plusSlug, receiverSlugs } from '../bashkite/reform.ts';

export const caseTopics: Record<string, { label: string; color: string }> = {
  'infrastructure-land': { label: 'Toka & infrastruktura', color: '#c46b3a' },
  'public-funds-health': { label: 'Paratë publike', color: '#2b5f8a' },
  'justice-crime': { label: 'Krimi & drejtësia', color: '#6b4a8a' },
  'life-safety-state': { label: 'Jeta & siguria', color: '#3f9b6b' },
  'cyber-data': { label: 'Të dhënat personale', color: '#7d7d7d' },
};
/** As the dossier marks them: "investigation" covers cases already in court, "convicted" those with at least one conviction. */
export const caseStatuses: Record<string, { label: string; color: string }> = {
  investigation: { label: 'Në hetim ose gjykim', color: '#b7791f' },
  convicted: { label: 'Ka dënime', color: '#0f766e' },
  audit: { label: 'Gjetje auditimi', color: '#2b5f8a' },
  'no-process': { label: 'Pa proces penal', color: 'var(--line-strong)' },
};

/** The bashki (today's slug) each place of the dossier lies in; [] for a river that crosses many. */
const bashkiaOf: Record<string, string[]> = {
  Tiranë: ['tirane'], Sharrë: ['tirane'], Laprakë: ['tirane'],
  Durrës: ['durres'], 'Porto Romano': ['durres'], Sukth: ['durres'], Shijak: ['shijak'], Krujë: ['kruje'], Kavajë: ['kavaje'],
  Vlorë: ['vlore'], Sazan: ['vlore'], Zvërnec: ['vlore'], Akërni: ['vlore'], Llogara: ['vlore', 'himare'],
  Sarandë: ['sarande'], Limion: ['sarande'], Ksamil: ['sarande'], Butrint: ['sarande'], 'Gjiri i Manastirit': ['sarande'],
  Fier: ['fier'], 'Patos-Marinzë': ['patos', 'roskovec'], Elbasan: ['elbasan'], Xibrakë: ['elbasan'],
  Kukës: ['kukes'], Morinë: ['kukes'], Milot: ['kurbin'], Rrëshen: ['mirdite'], Kaçinar: ['mirdite'], Lezhë: ['lezhe'],
  Dibër: ['diber'], Lurë: ['diber'], Mat: ['mat'], Valbonë: ['tropoje'], Velipojë: ['shkoder'], Rrjoll: ['shkoder'], Vjosë: [],
};
/** Cases about a state institution or the whole country, which the dossier pins on Tirana or on border points. */
const stateCases = new Set(['tims-sulmi-iranian', 'fondet-saspac-eusair', 'tenderet-evis-berberi', 'tenderet-universiteti-bujqesor', 'protesta-studentore-pakti-universitetin']);

const newMap = new Map(newMapCities.map((c) => [c.slug, c]));
export const onNewMap = (slug: string): City => {
  const into = mergedInto[slug] ?? slug;
  return newMap.get(receiverSlugs.includes(into) ? plusSlug(into) : into) ?? (() => { throw new Error(`dosja.ts: bashkia "${slug}" nuk ekziston`); })();
};

export interface Case {
  id: string; title: string; topic: string; status: string; year: string; period: string; summary: string;
  paragraphs: string[]; cost: string; sources: { label: string; url: string }[];
  /** The bashki of the new map it happened in; none for a national case. */
  cities: City[]; places: string[];
}

/** The cases of a bashki. The dossier follows the new map: an old bashki that merged gets the cases of the merged one. */
export const casesOf = (city: City): Case[] => {
  const { slug } = city.plus ? city : onNewMap(city.slug);
  return cases.filter((c) => c.cities.some((x) => x.slug === slug));
};

/** The bashki of a case, else its places. */
export const whereOf = (c: Case) => (c.cities.length ? c.cities.map((x) => x.name).join(', ') : c.places.join(', ') || 'Kombëtare');

const placesOf = new Map<string, { name: string; national: boolean }[]>();
for (const r of csvRows(linksCsv, 'lidhje.csv')) if (r.lloji === 'vend')
  placesOf.set(r.dosje_id, [...(placesOf.get(r.dosje_id) ?? []), { name: r.emri, national: r.roli === 'nationwide' }]);

/** "Title | https://…", "https://… (note)" or a bare address. */
const sourcesOf = (text: string) => text.split('\n').flatMap((line) => {
  const url = line.match(/https?:\/\/\S+/)?.[0];
  if (!url) return [];
  const title = line.includes(' | ') ? line.split(' | ')[0].trim() : '';
  return [{ url, label: title || new URL(url.replace(/^https:\/\/web\.archive\.org\/web\/\d+\//, '')).hostname.replace(/^www\./, '') }];
});

const dossierCases: Case[] = csvRows(casesCsv, 'dosje.csv').filter((r) => r.kategori !== 'source-claim').map((r) => {
  const where = `dosje.csv, rreshti ${r._line}`;
  if (!r.id || !r.titull || !r.permbledhje) throw new Error(`${where}: mungon një fushë`);
  if (!caseTopics[r.kategori]) throw new Error(`${where}: kategoria "${r.kategori}" nuk njihet`);
  if (!caseStatuses[r.statusi]) throw new Error(`${where}: statusi "${r.statusi}" nuk njihet`);
  const places = placesOf.get(r.id) ?? [];
  const local = stateCases.has(r.id) || places.some((p) => p.national) ? [] : places;
  const slugs = local.flatMap((p) => bashkiaOf[p.name] ?? (() => { throw new Error(`${where}: vendi "${p.name}" mungon te bashkiaOf (dosja.ts)`); })());
  return {
    id: r.id, title: r.titull, topic: r.kategori, status: r.statusi, year: r.viti_fillimit, period: r.periudha, summary: r.permbledhje,
    paragraphs: r.pershkrim.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean), cost: r.kosto_tekst, sources: sourcesOf(r.burimet),
    cities: [...new Set(slugs.map(onNewMap))], places: local.map((p) => p.name),
  };
}).filter((c) => c.sources.length);

/** One row per case, with the old bashki it is about in `bashkia`; every row needs a source. */
const localCases: Case[] = csvRows(localCsv, 'dosje-vendore.csv').map((r) => {
  const where = `dosje-vendore.csv, rreshti ${r._line}`;
  const city = cities.find((c) => c.slug === r.bashkia), sources = sourcesOf(r.burimet);
  if (!city) throw new Error(`${where}: bashkia "${r.bashkia}" nuk njihet`);
  if (!r.id || !r.titull || !r.permbledhje || !sources.length) throw new Error(`${where}: mungon një fushë`);
  if (!caseTopics[r.kategori]) throw new Error(`${where}: kategoria "${r.kategori}" nuk njihet`);
  if (!caseStatuses[r.statusi]) throw new Error(`${where}: statusi "${r.statusi}" nuk njihet`);
  return {
    id: r.id, title: r.titull, topic: r.kategori, status: r.statusi, year: r.viti_fillimit, period: r.periudha, summary: r.permbledhje,
    paragraphs: r.pershkrim.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean), cost: r.kosto_tekst, sources,
    cities: [onNewMap(city.slug)], places: [city.name],
  };
});
export const dossierCount = dossierCases.length, localCount = localCases.length;
export const cases: Case[] = [...dossierCases, ...localCases].sort((a, b) => b.year.localeCompare(a.year));
{
  const twice = cases.find((c, i) => cases.findIndex((x) => x.id === c.id) !== i);
  if (twice) throw new Error(`dosja.ts: çështja "${twice.id}" është dy herë`);
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
/** How many titles the map pop-up lists; court cases come before audit findings. */
const TITLES = 6;
/** A title of the dossier can run to two lines: the pop-up cuts it at a word. */
const short = (s: string) => (s.length <= 75 ? s : `${s.slice(0, 72).replace(/[\s,:(–—-]+\S*$/, '')}…`);
export const statusOrder = ['convicted', 'investigation', 'no-process', 'audit'];
export const tipTitles = (titles: string[]) => {
  const rest = titles.length - TITLES;
  return titles.slice(0, TITLES).map((t) => `<br>· ${escape(short(t))}`).join('') + (rest > 0 ? `<br>+${rest} ${rest === 1 ? 'tjetër' : 'të tjera'}` : '');
};
