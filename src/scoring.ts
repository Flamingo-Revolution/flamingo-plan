/**
 * The points of a policy in a bashki, with the weights the visitor gave (/cilesimet/). The same function runs when the site is built, with
 * the standard weights, and in the browser, with the visitor's. What each part rests on comes from adapt.py. Imports no data.
 */
export type Leaning = 'majtas' | 'qender' | 'gjelber' | 'djathtas' | 'tjeter';
export type Part = 'profile' | 'indicators' | 'problems' | 'reports' | 'direction';
/** What a part is made of, each with a weight of its own inside it. */
export type CaseKind = 'convicted' | 'investigation' | 'audit' | 'no-process';
/** Who wrote a report, and what it does for a policy: the types and the point columns of burimet.csv. */
export type Author = 'klsh' | 'institucion-vendas' | 'institut-vendas' | 'institut-nderkombetar' | 'organizate-zhvillimi' | 'banke';
export type Back = 'mbeshtet' | 'kerkon';
export type ReportPoints = `${Author}:${Back}`;
export type Weight = 'profile' | 'indicators' | 'problems' | 'reports' | 'general' | 'osm' | CaseKind | ReportPoints | 'national' | 'similar' | Leaning;
/** In %; the points of the reports as they are, out of PART. */
export type Weights = Record<Weight, number>;

export const leanings: Record<Leaning, string> = { majtas: 'Majtas', qender: 'Në qendër', gjelber: 'I gjelbër', djathtas: 'Djathtas', tjeter: 'Tjetër' };
export const backs: Record<Back, string> = { mbeshtet: 'E mbështet', kerkon: 'E kërkon' };
/** The points of a report by who wrote it, when it supports a policy and when it asks for it: burimet.csv, checked in studimet.ts. */
export const authors: Record<Author, { name: string; points: Record<Back, number> }> = {
  klsh: { name: 'KLSH', points: { mbeshtet: 4, kerkon: 8 } },
  'institucion-vendas': { name: 'Institucione shqiptare dhe ministri', points: { mbeshtet: 3, kerkon: 6 } },
  'institut-vendas': { name: 'Institute shqiptare', points: { mbeshtet: 3, kerkon: 6 } },
  'institut-nderkombetar': { name: 'Institute ose organizata ndërkombëtare', points: { mbeshtet: 4, kerkon: 6 } },
  'organizate-zhvillimi': { name: 'Organizata ndërkombëtare zhvillimi', points: { mbeshtet: 2, kerkon: 4 } },
  banke: { name: 'Banka', points: { mbeshtet: 1, kerkon: 2 } },
};
const reportPoints = (Object.keys(authors) as Author[]).flatMap((a) => (Object.keys(backs) as Back[]).map((b) => ({ key: `${a}:${b}` as ReportPoints, name: `${authors[a].name} (${backs[b].toLowerCase()})`, points: authors[a].points[b] })));
/** The names of the weights, as the pages say them. */
export const weightNames: Record<Weight, string> = {
  profile: 'Profili', general: 'Politika për çdo bashki', indicators: 'Treguesit', osm: 'OpenStreetMap',
  problems: 'Problematikat', convicted: 'Me dënime', investigation: 'Në hetim ose gjykim', audit: 'Gjetje auditimi', 'no-process': 'Pa proces penal',
  reports: 'Raportet', ...(Object.fromEntries(reportPoints.map((r) => [r.key, r.name])) as Record<ReportPoints, string>), national: 'Raporte për gjithë vendin',
  similar: 'Politika të ngjashme',
  ...leanings,
};
export const leaningKeys = Object.keys(leanings) as Leaning[];

/** The shares start whole and the visitor only turns them down; the points of the reports go both ways, up to PART. Directions that weigh the same are neutral: the side then gives no points. */
export const weightKeys = Object.keys(weightNames) as Weight[];
export const standard = { ...Object.fromEntries(weightKeys.map((k) => [k, 100])), ...Object.fromEntries(reportPoints.map((r) => [r.key, r.points])) } as Weights;
export const STEP = 10;
/** Whether it is points and not a share. */
export const isPoints = (k: Weight): k is ReportPoints => k.includes(':');
export const allowed = (k: Weight, v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (isPoints(k) ? (v as number) <= PART : (v as number) <= 100 && (v as number) % STEP === 0);
/** A weight as the pages write it. */
export const say = (k: Weight, n: number) => (isPoints(k) ? `${n} pikë` : `${n}%`);
/** What a need that only OpenStreetMap shows is worth, beside one an institution measures, before the visitor's weight: ON_MAP in adapt.py. */
const ON_MAP = 0.5;
/** Points of a documented case, and what a report on the whole country is worth beside one on this bashki: PER_CASE and NATIONAL there. */
const PER_CASE = 5, NATIONAL = 0.5;

/** The most points of a part: PART in adapt.py. */
export const PART = 10;

/** What the points of one policy are counted from. */
export interface Points {
  profile: number; /** Made for no kind of bashki in particular. */ general: boolean;
  /** Documented cases here by status, and how many institutions back it by type and by what their reports do ("klsh:kerkon+mbeshtet"): on this bashki, on the whole country. */
  cases: Partial<Record<CaseKind, number>>; reports: Record<string, [here: number, country: number]>;
  /** The strongest need an institution measures, and the strongest that only OpenStreetMap shows, before its weight. */
  measured?: number; mapped?: number;
  /** Per direction, by how many of its party lists propose the policy in Europe; out of PART. */
  sides: Partial<Record<Leaning, number>>;
  /** What makes it like another one: the services it is about, and the need it answers, by what shows it. */
  services: string[]; needs: { measured?: string; mapped?: string };
  /** The policy it contradicts (`perjashton`). */
  excludes?: string;
  /** The policies much like it, with which it shares a place (`grupi`). */
  group?: string;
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

/** What an institution gives a policy: once, by the most its reports do. */
const worth = (key: string, w: Weights) => { const [by, does] = key.split(':'); return Math.max(...does.split('+').map((b) => w[`${by}:${b}` as ReportPoints])); };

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
    reports: Math.min(PART, Math.floor(Object.entries(p.reports).reduce((n, [k, [here, country]]) => n + worth(k, w) * (here + (NATIONAL * country * w.national) / 100), 0) + 0.5)),
    direction: side ? Math.round(match / top) : null,
  };
  const share: Record<Part, number> = { profile: w.profile, indicators: w.indicators, problems: w.problems, reports: w.reports, direction: side };
  const keys = Object.keys(share) as Part[];
  const weighted = Object.fromEntries(keys.map((k) => [k, parts[k] === null ? null : (share[k] * parts[k]!) / 100])) as Record<Part, number | null>;
  return { parts, weighted, share, from, total: keys.reduce((n, k) => n + share[k] * (parts[k] ?? 0), 0) / 100, max: (PART * keys.reduce((n, k) => n + share[k], 0)) / 100 };
}

export interface Chosen<T> {
  chosen: { row: T; result: Result; /** The policy of its group whose place it shares. */ with?: string }[];
  /** Policies whose points were enough, left out for one already chosen: like it, or against it. */
  passed: Map<string, { id: string; against: boolean }>;
}
/**
 * The policies suggested with the visitor's own weights: up to `n`, one by one, the one with most points first. A policy like one already
 * chosen (same service or same need) keeps only `similar` of its points, again for each one it is like; at 0% it is not accepted. Two that
 * contradict each other never go together. One of the same group as a chosen policy (`grupi`) joins it and takes no place of its own. Level ones keep the order they come in, the standard one.
 */
export function choose<T extends { id: string; points: Points }>(rows: T[], w: Weights, n: number): Chosen<T> {
  const all = rows.map((row) => {
    const result = score(row.points, w), need = result.from && row.points.needs[result.from];
    return { row, result, like: [...row.points.services, ...(need ? [`nevoja:${need}`] : [])] };
  });
  const chosen: ((typeof all)[number] & { with?: string })[] = [];
  const places = () => chosen.filter((c) => !c.with).length;
  const against = (a: T, b: T) => a.points.excludes === b.id || b.points.excludes === a.id;
  const alike = (x: (typeof all)[number]) => chosen.filter((c) => c.like.some((k) => x.like.includes(k)));
  while (places() < n) {
    let best: (typeof all)[number] | undefined, most = -1;
    for (const x of all) {
      if (chosen.some((c) => c.row === x.row) || chosen.some((c) => against(c.row, x.row))) continue;
      const keeps = (w.similar / 100) ** alike(x).length, total = x.result.total * keeps;
      if (keeps && total > most) { best = x; most = total; }
    }
    if (!best) break;
    const { group } = best.row.points, lead = group && chosen.find((c) => !c.with && c.row.points.group === group);
    chosen.push(lead ? { ...best, with: lead.row.id } : best);
  }
  const passed: Chosen<T>['passed'] = new Map();
  for (const x of [...all].sort((a, b) => b.result.total - a.result.total).slice(0, n)) if (!chosen.some((c) => c.row === x.row)) {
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
