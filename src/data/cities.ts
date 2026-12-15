/**
 * Typed access to the generated data (`npm run data`): data/generated/national.json for all 61 bashki and
 * data/generated/cities/<slug>.json for the units of each, plus the helpers the pages share.
 */
import national from '../../data/generated/national.json';
import { indexPillars, pillarKeys, type PillarKey } from './pillars.ts';
import { mergedInto, partsOf, plusName, plusSlug, receiverSlugs } from './reform.ts';

export type Access = Record<PillarKey, number>;
export type Quality = Record<PillarKey, number | null>;

export interface City {
  id: number;
  slug: string;
  name: string;
  county: string;
  wikidata?: string;
  population?: { value: number; source: string };
  areaKm2: number;
  homes: number;
  units: number;
  counts: Access;
  access: Access;
  /** Quality 0–100 of the best rated service within reach (null: none rated), and % of homes that reach a rated one. */
  quality: Quality;
  rated: Access;
  /** Equal-weight mean coverage of six mapped services; bus stop proximity is excluded. */
  index: number;
  rank: number;
  cycleKm: number;
  /** Residential floor area in km², and how much of it is beyond walking distance of each pillar. */
  floorKm2: number;
  floorWithout: Access;
  center: [number, number];
  /** A merged ("Plus") bashki of the 2026 reform: the slugs of the old bashki it is made of, receiver first. */
  plus?: string[];
  /** How many bashki `rank` is out of: 61, or 46 for a Plus bashki ranked on the new map. */
  rankOf?: number;
}

export interface Unit {
  id: number;
  slug: string;
  name: string;
  kind: 'urban' | 'rural';
  areaKm2: number;
  homes: number;
  homesPerKm2: number;
  population?: { value: number; source: string };
  wikidata?: string;
  places: string[];
  counts: Access;
  access: Access;
  quality: Quality;
  rated: Access;
  cycleKm: number;
  /** Equal-weight mean coverage of six mapped services; bus stop proximity is excluded. */
  index: number;
  rank: number;
}

export interface CityData { fetchedAt: string; attribution: string; city: City; units: Unit[] }

export const data = national as unknown as {
  fetchedAt: string;
  attribution: string;
  country: { homes: number; cities: number; units: number; counts: Access; access: Access; floorKm2: number };
  cities: City[];
};
export const cities: City[] = data.cities;
export const country = data.country;

const files = import.meta.glob<CityData>('../../data/generated/cities/*.json', { eager: true, import: 'default' });
const bySlug = new Map(Object.values(files).map((f) => [f.city.slug, f]));

/**
 * The merged ("Plus") bashki of the 9 Oct 2026 reform, added up from the old ones (methodology #bashkimi). Units move
 * whole, so counts, homes and areas are sums; access is weighted by residential floor area, quality by the floor area
 * that reaches a rated service. Each Plus bashki is ranked among the 46 of the new map.
 */
const r1 = (n: number) => Math.round(n * 10) / 10;
function combine(slug: string): CityData {
  const parts = partsOf(slug).map((s) => bySlug.get(s)!);
  const cs = parts.map((p) => p.city), head = cs[0];
  const sum = (f: (c: City) => number) => cs.reduce((a, c) => a + f(c), 0);
  const floor = sum((c) => c.floorKm2);
  const per = <T,>(f: (k: PillarKey) => T) => Object.fromEntries(pillarKeys.map((k) => [k, f(k)])) as Record<PillarKey, T>;
  const access = per((k) => r1(floor ? sum((c) => c.access[k] * c.floorKm2) / floor : 0));
  const ratedW = (c: City, k: PillarKey) => (c.rated[k] / 100) * c.floorKm2;
  const quality = per((k) => {
    const w = sum((c) => (c.quality[k] == null ? 0 : ratedW(c, k)));
    return w ? Math.round(sum((c) => (c.quality[k] == null ? 0 : c.quality[k]! * ratedW(c, k))) / w) : null;
  });
  const units = parts.flatMap((p) => p.units).sort((a, b) => b.index - a.index).map((u, i) => ({ ...u, rank: i + 1 }));
  const city: City = {
    id: 1000 + head.id, slug, name: plusName(head.name), county: head.county,
    population: cs.every((c) => c.population) ? { value: sum((c) => c.population!.value), source: head.population!.source } : undefined,
    areaKm2: r1(sum((c) => c.areaKm2)), homes: sum((c) => c.homes), units: units.length,
    counts: per((k) => sum((c) => c.counts[k])), access, quality,
    rated: per((k) => r1(floor ? (100 * sum((c) => ratedW(c, k))) / floor : 0)),
    index: r1(indexPillars.reduce((a, k) => a + access[k], 0) / indexPillars.length), rank: 0, rankOf: 46,
    cycleKm: r1(sum((c) => c.cycleKm)), floorKm2: Math.round(floor * 100) / 100,
    floorWithout: per((k) => Math.round(sum((c) => c.floorWithout[k]) * 100) / 100),
    center: head.center, plus: cs.map((c) => c.slug),
  };
  return { fetchedAt: parts[0].fetchedAt, attribution: parts[0].attribution, city, units };
}
const plusData = receiverSlugs.map((r) => combine(plusSlug(r)));
// Rank on the new map: the 33 bashki the reform leaves alone and the 13 Plus ones.
const newMap = [...cities.filter((c) => !mergedInto[c.slug] && !receiverSlugs.includes(c.slug)), ...plusData.map((d) => d.city)].sort((a, b) => b.index - a.index);
plusData.forEach((d) => { d.city.rank = newMap.indexOf(d.city) + 1; bySlug.set(d.city.slug, d); });
/** The 13 merged bashki, each listed after the old bashki it is made of. */
export const plusCities: City[] = plusData.map((d) => d.city);
/** Every bashki with pages: the 61 of today, then the 13 Plus ones. */
export const allCities: City[] = [...cities, ...plusCities];

export function cityData(slug: string): CityData {
  const d = bySlug.get(slug);
  if (!d) throw new Error(`No data for city ${slug}: run npm run data`);
  return d;
}

/**
 * The 46 bashki of the new map, which the 2027 vote uses: the 33 the reform leaves alone and the 13 merged ones (Berat+).
 * Lists that readers pick from show these; the old bashki of a merger stay reachable from the banner on its page.
 */
export const newMapCities: City[] = [...cities.filter((c) => !mergedInto[c.slug] && !receiverSlugs.includes(c.slug)), ...plusCities];

/** Counties (qarqe) with their municipalities, alphabetical. */
export const counties = [...new Set(cities.map((c) => c.county))].sort((a, b) => a.localeCompare(b, 'sq'))
  .map((name) => ({ name, short: name.replace(/^Qarku i /, ''), cities: cities.filter((c) => c.county === name) }));

/** The same, on the new map. */
export const newCounties = counties.map((c) => ({ ...c, cities: newMapCities.filter((x) => x.county === c.name).sort((a, b) => a.name.localeCompare(b.name, 'sq')) }));

export const fmt = (n: number, d = 0) => n.toLocaleString('sq-AL', { maximumFractionDigits: d, minimumFractionDigits: d });
export const pct = (n: number) => `${Math.round(n)}%`;
export const fetchedLabel = new Date(data.fetchedAt).toLocaleDateString('sq-AL', { day: 'numeric', month: 'long', year: 'numeric' });

/** Equal-weight average of mapped-service coverage measures; transport stop proximity is excluded. */
export const indexOf = (access: Access) =>
  indexPillars.reduce((s, k) => s + access[k], 0) / indexPillars.length;
export const countryIndex = indexOf(country.access);

/** The units with the lowest access to a pillar, ignoring units with almost no homes. */
export const weakest = (units: Unit[], k: PillarKey, n = 3) => [...units].filter((u) => u.homes >= 50).sort((a, b) => a.access[k] - b.access[k]).slice(0, n);

/** Pillars sorted from weakest to strongest. */
export const byWeakness = (access: Access) => [...pillarKeys].sort((a, b) => access[a] - access[b]);

/** Five-step grade for an access share, used for colour and wording. */
export const grade = (v: number) => (v >= 95 ? 5 : v >= 85 ? 4 : v >= 70 ? 3 : v >= 40 ? 2 : 1);
export const gradeLabels = ['', 'Mungon', 'E dobët', 'E pjesshme', 'E mirë', 'E plotë'];

/** Homes per km² is meaningless for rural units: describe density in words instead. */
export const densityLabel = (u: Unit) => (u.homesPerKm2 > 500 ? 'qytet i dendur' : u.homesPerKm2 > 60 ? 'periferi' : 'zonë rurale');

/** Pillars a unit should act on first: below 85 % or clearly below the city. */
export const prioritiesOf = (u: Unit, city: City) => byWeakness(u.access).filter((k) => u.access[k] < 85 || u.access[k] < city.access[k] - 5);

/** Base URL of a city's pages. */
const baseUrl = import.meta.env.BASE_URL;
export const cityHref = (slug: string, page: '' | 'kandidatet' | 'programi' | 'raporto' | 'kontribuo' = '') => `${baseUrl}${slug}/${page ? `${page}/` : ''}`;
export const unitHref = (city: string, unit: string) => `${baseUrl}${city}/programi/${unit}/`;
