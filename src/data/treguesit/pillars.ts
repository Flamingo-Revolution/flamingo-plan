/**
 * The mapped service categories, from the country spec (scripts/local_elections/countries/albania/pillars.toml,
 * exported by `npm run analysis` to data/generated/analysis/pillars.json). Each has an OpenStreetMap rule, applied by the
 * data build (`npm run data`), and a proximity threshold. Transport stop proximity is reported separately from the
 * six-category summary because route frequency and usefulness are absent.
 */
import spec from '../../../data/generated/analysis/pillars.json' with { type: 'json' };

export type PillarKey = 'kopshte' | 'shkolla' | 'shendeti' | 'gjelberim' | 'loje' | 'transport' | 'kulture' | 'ndricimi' | 'tualete';

export interface Pillar {
  label: string;
  short: string;
  /** What is counted, in plain words. */
  hint: string;
  /** Straight-line distance in metres counted as "within walking distance". */
  walkM: number;
  /** Minutes on foot, as shown on the site. */
  minutes: number;
  color: string;
  /** The OpenStreetMap rule in one line, as the data build applies it. */
  rule: string;
}

export const pillars = spec.pillars as Record<PillarKey, Pillar>;
export const pillarKeys = Object.keys(pillars) as PillarKey[];
/** Coverage categories used in the summary score; bus-stop proximity remains a separate indicator. */
export const indexPillars = spec.indexPillars as PillarKey[];
/** Pillars ranked among what a city or unit lacks most; street lighting and toilets are shown but not ranked (their
 * OpenStreetMap coverage is incomplete). */
export const priorityPillars = spec.priorityPillars as PillarKey[];
/** Pillars drawn on the maps (services, buttons, filters); street lighting is measured but kept off the maps. */
export const mapPillars = spec.mapPillars as PillarKey[];
