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
 * The 2027 race is run on the new map of the 9 Oct 2026 reform (src/data/reform.ts): 46 bashki. A merged ("Plus")
 * bashki is one race, so its parts are added up from the old bashki it is made of: side changes and comparisons,
 * 2023 council seats, cases and events are summed, and one trail is kept per old bashki.
 */
import { cities, cityData } from './cities.ts';
import { mergedInto, partsOf, plusSlug, receiverSlugs } from './reform.ts';
import { councilRecords, unitRecords, type Side } from './history.ts';
import { partyOf } from './parties.ts';
import { eventsOf, incumbentOf, mandatesOf, scandalsOf } from '../editorial/index.ts';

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

const sideOf = (party?: string) => partyOf(party)?.id as Side | undefined;

/** The side holding a bashki after an election before 2015: its main town, or most of its old units. */
function sideBefore2015(slug: string, year: string): Side | undefined {
  const list = unitRecords[slug]?.[Number(year)] ?? [];
  const homes = new Map(cityData(slug).units.map((u) => [u.slug, u.homes]));
  const main = list.find((r) => r.unit === null)
    ?? [...list].filter((r) => r.town).sort((a, b) => (homes.get(b.unit!) ?? 0) - (homes.get(a.unit!) ?? 0))[0];
  if (main?.side) return main.side;
  const count = new Map<Side, number>();
  for (const r of list) if (r.side) count.set(r.side, (count.get(r.side) ?? 0) + 1);
  const [first, second] = [...count].sort((a, b) => b[1] - a[1]);
  return first && (!second || first[1] > second[1]) ? first[0] : undefined;
}

/** The side that won an election from 2015 on: the first mandate that began before the next one. */
function sideAfter2015(slug: string, year: string): Side | undefined {
  const next = { '2015': '2019', '2023': '2027' }[year]!;
  return sideOf(mandatesOf(slug).find((m) => m.from.slice(0, 4) >= year && m.from.slice(0, 4) < next)?.party);
}

/** The raw counts of one old bashki. */
function factsOf(slug: string) {
  const trail = swingYears.map((y) => (y === 'sot' ? sideOf(incumbentOf(slug)?.party) : Number(y) < 2015 ? sideBefore2015(slug, y) : sideAfter2015(slug, y)));
  let changes = 0, pairs = 0;
  for (let i = 1; i < trail.length; i++) {
    if (!trail[i - 1] || !trail[i]) continue;
    pairs++;
    if (trail[i - 1] !== trail[i]) changes++;
  }
  const c = councilRecords[slug]?.[2023];
  const seats = c && { ps: c.ps, pd: c.pd, tjeter: c.tjeter, total: c.total };
  const cases = scandalsOf(slug).length;
  const events = eventsOf(slug).filter((e) => e.date >= '2023-05').length;
  return { trail, changes, pairs, seats, cases, events };
}

/** The swing of a bashki of the new map, from the old bashki it is made of (one, or a receiver and those joining it). */
export function swingOf(slug: string): Swing {
  const members = partsOf(slug).length ? partsOf(slug) : [slug];
  const all = members.map(factsOf);
  const sum = (f: (x: (typeof all)[number]) => number) => all.reduce((a, x) => a + f(x), 0);
  const changes = sum((x) => x.changes), pairs = sum((x) => x.pairs);
  // Seats are added up only when every old bashki has its 2023 council.
  const seats = all.every((x) => x.seats)
    ? { ps: sum((x) => x.seats!.ps), pd: sum((x) => x.seats!.pd), tjeter: sum((x) => x.seats!.tjeter), total: sum((x) => x.seats!.total) }
    : undefined;
  const sorted = seats ? [seats.ps, seats.pd, seats.tjeter].sort((a, b) => b - a) : [];
  const cases = sum((x) => x.cases), events = sum((x) => x.events);
  const parts: Record<SwingPart, number | null> = {
    changes: pairs ? (changes / pairs) * 100 : null,
    closeness: seats && seats.total ? (1 - (sorted[0] - sorted[1]) / seats.total) * 100 : null,
    room: seats && seats.total ? (seats.tjeter / seats.total) * 100 : null,
    weakness: (Math.min(cases + events, 3) / 3) * 100,
  };
  const have = Object.values(parts).filter((v): v is number => v !== null);
  return { slug, members, index: have.reduce((s, v) => s + v, 0) / have.length, parts, trails: all.map((x) => x.trail), facts: { changes, pairs, seats, cases, events } };
}

/** The 46 bashki of the new map, most open first: the 33 the reform leaves alone and the 13 Plus ones. */
export const swing: Swing[] = [
  ...cities.filter((c) => !mergedInto[c.slug] && !receiverSlugs.includes(c.slug)).map((c) => c.slug),
  ...receiverSlugs.map(plusSlug),
].map(swingOf).sort((a, b) => b.index - a.index);
