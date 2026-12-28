/**
 * The swing index (indeksi i lëkundjes): how open each bashki's race looks for 2027, from 0 (settled) to 100 (open),
 * for an independent like Flamingo. It is an indicator built from the site's own data, not a forecast: there are no
 * polls and no vote shares per bashki after 2015.
 *
 * Four parts, each 0–100, weighted equally; a part without data is left out of the average and the bashki says so:
 *   changes     how often the side holding the bashki changed, over 2003, 2007, 2011, 2015, 2023 and today (2019 is
 *               left out: the opposition boycotted). Before 2015, the side of the main town (or, without a town, of
 *               most of the old units); after, the Mandatet tab. LSI counts as "other", as everywhere on the site.
 *   closeness   how close the 2023 council was: 100 when the two largest sides had the same seats.
 *   room        the share of 2023 council seats won outside PS and PD: voters already choosing someone else.
 *   weakness    documented cases (Skandalet) and disruptions since the last election (Ngjarjet: resignations,
 *               dismissals, court rulings, by-elections) in the bashki, 0 to 3 or more.
 * The 2023 council figures come from Wikipedia and are not yet checked against KQZ (data/elections/README.md).
 *
 * Computed by the Python analysis (scripts/local_elections/swing.py, `npm run analysis`, settings in the [swing] table
 * of scripts/local_elections/countries/albania/country.toml) into data/generated/analysis/swing.json; read here.
 *
 * The 2027 race is run on the new map of the 9 Oct 2026 reform (src/data/bashkite/reform.ts): 46 bashki. A merged ("Plus")
 * bashki is one race, so its parts are added up from the old bashki it is made of: side changes and comparisons,
 * 2023 council seats, cases and events are summed, and one trail is kept per old bashki.
 */
import data from '../../../data/generated/analysis/swing.json' with { type: 'json' };
import type { Side } from './history.ts';

export const swingParts = {
  changes: { label: 'Ndryshime', long: 'Sa herë ka ndryshuar krahu që e qeveris, 2003–sot' },
  closeness: { label: 'Ngushtësia', long: 'Sa ngushtë u nda këshilli në 2023' },
  room: { label: 'Hapësira', long: 'Vende në këshill 2023 jashtë PS dhe PD' },
  weakness: { label: 'Dobësia', long: 'Raste të dokumentuara dhe ngjarje që nga zgjedhjet e fundit' },
} as const;
export type SwingPart = keyof typeof swingParts;

export interface Swing {
  /** The bashki of the new map: an old slug, or a Plus one (kavaje-plus). */
  slug: string;
  /** The old bashki it is made of, receiver first; just [slug] when the reform leaves it alone. */
  members: string[];
  /** 0–100; the mean of the parts that have data. */
  index: number;
  parts: Record<SwingPart, number | null>;
  /** Per old bashki (as `members`), the side holding it at each point of `swingYears`, for the trail shown next to the index. */
  trails: (Side | undefined)[][];
  /** The raw counts behind the parts, for the page to explain them. */
  facts: { changes: number; pairs: number; seats?: { ps: number; pd: number; tjeter: number; total: number }; cases: number; events: number };
}

export const swingYears = ['2003', '2007', '2011', '2015', '2023', 'sot'] as const;

/** The 46 bashki of the new map, most open first: the 33 the reform leaves alone and the 13 Plus ones. */
export const swing = data as Swing[];
const bySlug = new Map(swing.map((s) => [s.slug, s]));

/** The swing of a bashki of the new map. */
export function swingOf(slug: string): Swing {
  const s = bySlug.get(slug);
  if (!s) throw new Error(`No swing index for ${slug}: run npm run analysis`);
  return s;
}
