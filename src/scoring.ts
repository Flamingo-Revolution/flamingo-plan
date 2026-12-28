/**
 * The points of a policy in a bashki, with the weights the visitor gave (/cilesimet/). The same function runs when the site is built, with
 * the standard weights, and in the browser, with the visitor's. What each part rests on comes from adapt.py. Imports no data.
 */
export type Leaning = 'majtas' | 'qender' | 'gjelber' | 'djathtas' | 'tjeter';
export type Part = 'profile' | 'indicators' | 'problems' | 'reports' | 'direction';
/** What a part is made of, each with a weight of its own inside it. */
export type CaseKind = 'convicted' | 'investigation' | 'audit' | 'no-process';
export type Author = 'klsh' | 'vendas' | 'nderkombetar' | 'banke';
export type Weight = 'profile' | 'indicators' | 'problems' | 'reports' | 'general' | 'osm' | CaseKind | Author | 'national' | 'similar' | Leaning;
/** In %. */
export type Weights = Record<Weight, number>;

export const leanings: Record<Leaning, string> = { majtas: 'Majtas', qender: 'Në qendër', gjelber: 'I gjelbër', djathtas: 'Djathtas', tjeter: 'Tjetër' };
/** The names of the weights, as the pages say them. */
export const weightNames: Record<Weight, string> = {
  profile: 'Profili', general: 'Politika për çdo bashki', indicators: 'Treguesit', osm: 'OpenStreetMap',
  problems: 'Problematikat', convicted: 'Me dënime', investigation: 'Në hetim ose gjykim', audit: 'Gjetje auditimi', 'no-process': 'Pa proces penal',
  reports: 'Raportet', klsh: 'KLSH', vendas: 'Institucione dhe institute shqiptare', nderkombetar: 'Organizata ndërkombëtare', banke: 'Banka', national: 'Raporte për gjithë vendin',
  similar: 'Politika të ngjashme',
  ...leanings,
};
export const leaningKeys = Object.keys(leanings) as Leaning[];

/** Everything starts whole and the visitor only turns down. Directions that weigh the same are neutral: the side then gives no points. */
export const weightKeys = Object.keys(weightNames) as Weight[];
export const standard = Object.fromEntries(weightKeys.map((k) => [k, 100])) as Weights;
export const STEP = 10;
/** What a need that only OpenStreetMap shows is worth, beside one an institution measures, before the visitor's weight: ON_MAP in adapt.py. */
const ON_MAP = 0.5;
/** Points of a documented case, and what a report on the whole country is worth beside one on this bashki: PER_CASE and NATIONAL there. */
const PER_CASE = 5, NATIONAL = 0.5;

/** The most points of a part: PART in adapt.py. */
export const PART = 10;

/** What the points of one policy are counted from. */
export interface Points {
  profile: number; /** Made for no kind of bashki in particular. */ general: boolean;
  /** Documented cases here by status, and points of the reports by who wrote them: on this bashki, on the whole country. */
  cases: Partial<Record<CaseKind, number>>; reports: Partial<Record<Author, [here: number, country: number]>>;
  /** The strongest need an institution measures, and the strongest that only OpenStreetMap shows, before its weight. */
  measured?: number; mapped?: number;
  /** Per direction, by how many of its party lists propose the policy in Europe; out of PART. */
  sides: Partial<Record<Leaning, number>>;
  /** What makes it like another one: the services it is about, and the need it answers, by what shows it. */
  services: string[]; needs: { measured?: string; mapped?: string };
  /** The policy it contradicts (`perjashton`). */
  excludes?: string;
}
export interface Result {
  /** Out of PART each, before their weight; null without a figure. */
  parts: Record<Part, number | null>;
  /** What each adds to the total, after its weight, and that weight in %; for the direction, how far the directions differ. */
  weighted: Record<Part, number | null>; share: Record<Part, number>;
  /** Which need the indicators rest on. */
  from?: 'measured' | 'mapped';
  total: number; max: number;
}

export function score(p: Points, w: Weights): Result {
  const mapped = p.mapped === undefined ? undefined : (p.mapped * ON_MAP * w.osm) / 100;
  const from = mapped !== undefined && (p.measured === undefined || mapped > p.measured) ? 'mapped' : p.measured !== undefined ? 'measured' : undefined;
  const need = from === 'mapped' ? mapped! : p.measured;
  // The directions are one part: the best match counts, so a policy of two sides is not counted twice. The part weighs as much as the
  // directions differ: nothing when they are level, whole when one is at 100% and another at 0%.
  const own = leaningKeys.map((k) => w[k]), top = Math.max(...own), side = top - Math.min(...own);
  const match = Math.max(...leaningKeys.map((k) => w[k] * (p.sides[k] ?? 0)));
  const parts = {
    profile: p.general ? (p.profile * w.general) / 100 : p.profile, indicators: need === undefined ? null : Math.floor(need + 0.5), 
    problems: Math.min(PART, (PER_CASE * Object.entries(p.cases).reduce((n, [k, x]) => n + x * w[k as CaseKind], 0)) / 100),
    reports: Math.min(PART, Math.floor(Object.entries(p.reports).reduce((n, [k, [here, country]]) => n + (w[k as Author] * (here + (NATIONAL * country * w.national) / 100)) / 100, 0) + 0.5)),
    direction: side ? Math.round(match / top) : null,
  };
  const share: Record<Part, number> = { profile: w.profile, indicators: w.indicators, problems: w.problems, reports: w.reports, direction: side };
  const keys = Object.keys(share) as Part[];
  const weighted = Object.fromEntries(keys.map((k) => [k, parts[k] === null ? null : (share[k] * parts[k]!) / 100])) as Record<Part, number | null>;
  return { parts, weighted, share, from, total: keys.reduce((n, k) => n + share[k] * (parts[k] ?? 0), 0) / 100, max: (PART * keys.reduce((n, k) => n + share[k], 0)) / 100 };
}

export interface Chosen<T> {
  chosen: { row: T; result: Result }[];
  /** Policies whose points were enough, left out for one already chosen: like it, or against it. */
  passed: Map<string, { id: string; against: boolean }>;
}
/**
 * The policies suggested with the visitor's own weights: up to `n`, one by one, the one with most points first. A policy like one already
 * chosen (same service or same need) keeps only `similar` of its points, again for each one it is like; at 0% it is not accepted. Two that
 * contradict each other never go together. Level ones keep the order they come in, the standard one.
 */
export function choose<T extends { id: string; points: Points }>(rows: T[], w: Weights, n: number): Chosen<T> {
  const all = rows.map((row) => {
    const result = score(row.points, w), need = result.from && row.points.needs[result.from];
    return { row, result, like: [...row.points.services, ...(need ? [`nevoja:${need}`] : [])] };
  });
  const chosen: typeof all = [];
  const against = (a: T, b: T) => a.points.excludes === b.id || b.points.excludes === a.id;
  const alike = (x: (typeof all)[number]) => chosen.filter((c) => c.like.some((k) => x.like.includes(k)));
  while (chosen.length < n) {
    let best: (typeof all)[number] | undefined, most = -1;
    for (const x of all) {
      if (chosen.includes(x) || chosen.some((c) => against(c.row, x.row))) continue;
      const keeps = (w.similar / 100) ** alike(x).length, total = x.result.total * keeps;
      if (keeps && total > most) { best = x; most = total; }
    }
    if (!best) break;
    chosen.push(best);
  }
  const passed: Chosen<T>['passed'] = new Map();
  for (const x of [...all].sort((a, b) => b.result.total - a.result.total).slice(0, n)) if (!chosen.includes(x)) {
    const rival = chosen.find((c) => against(c.row, x.row)), other = rival ?? alike(x)[0];
    if (other) passed.set(x.row.id, { id: other.row.id, against: !!rival });
  }
  return { chosen, passed };
}

/** The one direction that weighs most; none when level. */
export const mainLeaning = (w: Weights): Leaning | undefined => {
  const top = Math.max(...leaningKeys.map((k) => w[k])), own = leaningKeys.filter((k) => w[k] === top);
  return own.length === 1 ? own[0] : undefined;
};
export const isStandard = (w: Weights) => weightKeys.every((k) => w[k] === standard[k]);
/** Whether the directions count at all. */
export const isDirected = (w: Weights) => leaningKeys.some((k) => w[k] !== w[leaningKeys[0]]);
