/**
 * The table of /metodologjia/shembulli/ (“Renditja sipas pikëve”): the policies of a bashki by their points with the visitor's weights, and which are in the first
 * three places. One rule: go down the list; each policy takes the next place, or shares the place of the one above it that it is like (alikeTo: the same problem
 * or the same group); after the third place nothing with fewer points gets in. So no policy that can enter stays out below one with fewer points, unless
 * it contradicts one that is in. Those that can never enter have no place and stand apart. It does not choose the programme: that is choose() in scoring.ts.
 * Imports no data. Checked for every bashki by `npm test` (scripts/check-ranking.ts).
 */
import { alikeTo, score, standard, type Points, type Result, type Weights } from './scoring.ts';

export const PLACES = 3, ROWS = 15;
export interface Ranked { id: string; title: string; /** May be suggested here: made for this kind and size of bashki. */ open: boolean; points: Points }
export interface Row<T extends Ranked> {
  policy: T; /** Its place among all that can enter, now and with the standard weights; undefined for those that cannot. */ place?: number; before?: number;
  now: Result; was: Result; /** In the first three places, now and with the standard weights. */ in: boolean; wasIn: boolean;
  /** The policy whose place it shares, and for the leader of a place those that share it. */ with?: T; mates: T[];
}
export interface Table<T extends Ranked> { rows: Row<T>[]; /** Those that cannot enter whatever their points. */ apart: Row<T>[] }

/** To the hundredth, so that sums of decimals that are level stay level. */
const cents = (n: number) => Math.round(100 * n);

/** The places by points: who leads each and who shares it. `list` from the most points to the fewest. */
function places<T extends Ranked>(list: T[], total: (p: T) => number): Map<string, T | undefined> {
  const top = new Map<string, T | undefined>(), leads: T[] = [], taken: T[] = [];
  let last = -Infinity;
  for (const p of list) {
    if (leads.length === PLACES && total(p) < last) break;
    if (taken.some((x) => x.points.excludes === p.id || p.points.excludes === x.id)) continue;
    const lead = leads.find((l) => alikeTo(l, p));
    if (!lead && leads.length === PLACES) continue;
    if (!lead) { leads.push(p); last = total(p); }
    top.set(p.id, lead);
    taken.push(p);
  }
  return top;
}

/** `always`: the policies the table must show wherever they stand (the ten of the example). `covered`: what the policies of every programme already answer. */
export function table<T extends Ranked>(policies: T[], weights: Weights, always: string[], covered: string[] = []): Table<T> {
  const results = new Map(policies.map((p) => [p.id, { was: score(p.points, standard), now: score(p.points, weights) }]));
  const able = policies.filter((p) => p.open && p.points.order !== undefined && !covered.includes(p.id));
  const at = (by: 'was' | 'now') => {
    const total = (p: T) => cents(results.get(p.id)![by].total);
    // level ones as the programme takes them
    const list = [...able].sort((a, b) => total(b) - total(a) || a.points.order! - b.points.order!), top = places(list, total);
    // among level ones those that are in come first, a leader before what shares its place
    const rank = (p: T) => (!top.has(p.id) ? 2 : top.get(p.id) ? 1 : 0);
    list.sort((a, b) => total(b) - total(a) || rank(a) - rank(b) || a.points.order! - b.points.order!);
    return { list, top, place: new Map(list.map((p, i) => [p.id, i + 1])) };
  };
  const was = at('was'), now = at('now');
  const row = (policy: T): Row<T> => ({
    policy, place: now.place.get(policy.id), before: was.place.get(policy.id), ...results.get(policy.id)!, in: now.top.has(policy.id), wasIn: was.top.has(policy.id),
    with: now.top.get(policy.id), mates: able.filter((p) => now.top.get(p.id)?.id === policy.id),
  });
  return {
    rows: now.list.filter((p, i) => i < ROWS || now.top.has(p.id) || was.top.has(p.id) || always.includes(p.id)).map(row),
    apart: policies.filter((p) => always.includes(p.id) && !able.includes(p)).map(row).sort((a, b) => cents(b.now.total) - cents(a.now.total)),
  };
}
