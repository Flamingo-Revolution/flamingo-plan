/**
 * The data catalogue (/te-dhenat/katalogu/): every CSV and GeoJSON behind the analysis, measured by
 * scripts/local_elections/opendata.py from countries/albania/datasets.toml and written to
 * data/generated/analysis/datasets.json by `npm run analysis`. The downloads are in public/data/katalogu/. Edit the
 * TOML, not this file: it only gives the JSON types and a few helpers.
 */
import catalogue from '../../../data/generated/analysis/datasets.json' with { type: 'json' };

export type Level = 'country' | 'region' | 'municipality' | 'unit' | 'mixed';

export interface Column {
  name: string;
  /** numër, tekst, datë, lidhje or bosh (empty). */
  type: string;
  label?: string;
  filled: number;
  distinct: number;
  min?: number;
  max?: number;
  /** Every value, when the column is a category: the explorer offers it as a filter. */
  values?: string[];
}

export interface DataFile { path: string; bytes: number; rows?: number; source?: string }

export interface Dataset {
  id: string;
  title: string;
  description: string;
  theme: string;
  source: { label: string; url?: string; date?: string };
  licence: string;
  level: Level;
  usedIn: { label: string; href: string }[];
  format: 'csv' | 'geojson';
  rows: number;
  columns: Column[];
  updated?: string;
  geometry?: string[];
  bbox?: [number, number, number, number];
  /** One file for the whole country… */
  file?: DataFile;
  /** …or one per bashki of today (the 61), by slug. */
  perCity?: boolean;
  files?: Record<string, DataFile>;
  /** The column naming the place, when the file has one. */
  place?: string;
  /**
   * The bashki the dataset covers, by slug (the 61 and the merged ones): for a single file, the values of `place`
   * that belong to it (its own id, its units, or its qark); for per-city files, the slugs of its files.
   */
  cities?: Record<string, string[]>;
  /** false for a file under data/ that datasets.toml does not describe yet: listed with a plain entry. */
  described?: boolean;
  /** Labels for coded columns: { column: { code: label } }. */
  lookup?: Record<string, Record<string, string>>;
}

/**
 * A PDF the data is taken from: cited by a table's rows (budgets, plans, election results), linked by a data folder's
 * README, given as a dataset's source, or listed in datasets.toml [[documents]].
 */
export interface SourceDocument {
  url: string;
  title: string;
  /** Its host (instat.gov.al), or the archived host for a Wayback Machine copy. */
  publisher: string;
  /** The ids of the datasets that use it. */
  datasets: string[];
  /** The places it is about (place ids), when the rows citing it name one; else it is national. */
  places?: string[];
  /** The bashki those places cover, by slug, for the filter. */
  cities?: string[];
}

export interface CatalogueCity { slug: string; name: string; region: string; parts: string[] | null }

export const generatedAt = catalogue.generatedAt;
export const themes = catalogue.themes as Record<string, string>;
export const levels = catalogue.levels as Record<Level, string>;
export const placeNames = catalogue.places as Record<string, string>;
export const datasets = catalogue.datasets as unknown as Dataset[];
export const catalogueCities = catalogue.cities as CatalogueCity[];
export const documents = (catalogue.documents ?? []) as SourceDocument[];
/** The PDFs a dataset uses. */
export const documentsOf = (id: string) => documents.filter((doc) => doc.datasets.includes(id));

/** The old bashki that the 2026 reform merges: they keep their own entries, listed after the 46 of the new map. */
const absorbed = new Set(catalogueCities.flatMap((c) => c.parts ?? []));
export const cityGroups = [
  { label: 'Bashkitë e 2027', cities: catalogueCities.filter((c) => !absorbed.has(c.slug)) },
  { label: 'Para reformës (bashkitë që shkrihen)', cities: catalogueCities.filter((c) => absorbed.has(c.slug)) },
];

export const datasetHref = (id: string, city?: string) =>
  `${import.meta.env.BASE_URL}te-dhenat/katalogu/${id}/${city ? `?bashkia=${city}` : ''}`;
/** The documents view of the catalogue; `id`: only the PDFs of one dataset. */
export const documentsHref = (id?: string) =>
  `${import.meta.env.BASE_URL}te-dhenat/katalogu/?pamja=dokumentet${id ? `&te=${id}` : ''}`;
export const catalogueHref = (city?: string) => `${import.meta.env.BASE_URL}te-dhenat/katalogu/${city ? `?bashkia=${city}` : ''}`;

export const bytesLabel = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('sq-AL', { maximumFractionDigits: 1 })} MB`
  : `${Math.max(1, Math.round(n / 1000)).toLocaleString('sq-AL')} kB`;

export const formatLabel = (f: Dataset['format']) => (f === 'csv' ? 'CSV' : 'GeoJSON');

/** Total size of a dataset's downloads. */
export const sizeOf = (d: Dataset) => d.file?.bytes ?? Object.values(d.files ?? {}).reduce((s, f) => s + f.bytes, 0);
