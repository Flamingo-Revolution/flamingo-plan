/**
 * Typed access to the generated data (`npm run data`): src/data/national.json for all 61 bashki and
 * src/data/cities/<slug>.json for the units of each, plus the helpers the pages share.
 */
import national from './national.json';
import { pillarKeys, pillars, type PillarKey } from './pillars.ts';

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
  index: number;
  rank: number;
  cycleKm: number;
  /** Residential floor area in km², and how much of it is beyond walking distance of each pillar. */
  floorKm2: number;
  floorWithout: Access;
  center: [number, number];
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

const files = import.meta.glob<CityData>('./cities/*.json', { eager: true, import: 'default' });
const bySlug = new Map(Object.values(files).map((f) => [f.city.slug, f]));
export function cityData(slug: string): CityData {
  const d = bySlug.get(slug);
  if (!d) throw new Error(`No data for city ${slug}: run npm run data`);
  return d;
}

/** Counties (qarqe) with their municipalities, alphabetical. */
export const counties = [...new Set(cities.map((c) => c.county))].sort((a, b) => a.localeCompare(b, 'sq'))
  .map((name) => ({ name, short: name.replace(/^Qarku i /, ''), cities: cities.filter((c) => c.county === name) }));

export const fmt = (n: number, d = 0) => n.toLocaleString('sq-AL', { maximumFractionDigits: d, minimumFractionDigits: d });
export const pct = (n: number) => `${Math.round(n)}%`;
export const fetchedLabel = new Date(data.fetchedAt).toLocaleDateString('sq-AL', { day: 'numeric', month: 'long', year: 'numeric' });

/** Index weighted by the pillar weights. */
export const indexOf = (access: Access) =>
  pillarKeys.reduce((s, k) => s + access[k] * pillars[k].weight, 0) / pillarKeys.reduce((s, k) => s + pillars[k].weight, 0);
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
export const cityHref = (slug: string, page: '' | 'kandidatet' | 'plani27' | 'raporto' = '') => `/${slug}/${page ? `${page}/` : ''}`;
export const unitHref = (city: string, unit: string) => `/${city}/plani27/${unit}/`;
