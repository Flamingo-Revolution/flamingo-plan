/**
 * The points of a policy in a bashki, with the weights the visitor gave (/cilesimet/). The same function runs when the site is built, with
 * the standard weights, and in the browser, with the visitor's. What each part rests on comes from scoring.py. Imports no data.
 */
export type Leaning = 'majtas' | 'qender' | 'gjelber' | 'djathtas' | 'tjeter';
/** The social groups a policy can put first: the columns of grupet.csv, po or jo each. */
export const socialGroups = {
  'familje-me-femije': 'Familje me fëmijë të vegjël',
  'prinder-te-vetem': 'Prindër të vetëm',
  nxenes: 'Nxënës',
  'te-rinj': 'Të rinj dhe studentë',
  'profesioniste-te-rinj': 'Profesionistë të rinj',
  'te-moshuar': 'Të moshuar',
  gra: 'Gra',
  'aftesi-te-kufizuar': 'Persona me aftësi të kufizuara',
  'familje-ne-nevoje': 'Familje në nevojë',
  'rome-egjiptiane': 'Romë dhe egjiptianë',
  'lgbtq-diversiteti': 'LGBTQ+ dhe diversiteti',
  'te-papune': 'Të papunë',
  punetore: 'Punëtorë, edhe me turne',
  qiramarres: 'Qiramarrës',
  'te-kthyer': 'Të kthyer nga emigracioni',
  diaspora: 'Diaspora',
  'biznese-te-vogla': 'Biznese të vogla dhe zejtarë',
  artiste: 'Artistë dhe krijues',
  fermere: 'Fermerë',
  'banore-fshatra': 'Banorë të fshatrave',
} as const;
export type SocialGroup = keyof typeof socialGroups;
/** In alphabetical order of their name, as the pages list them. */
export const socialGroupKeys = (Object.keys(socialGroups) as SocialGroup[]).sort((a, b) => socialGroups[a].localeCompare(socialGroups[b], 'sq'));
/** Its name inside a sentence: the first letter in lower case, but LGBTQ+ stays as it is. */
export const groupInText = (g: SocialGroup) => socialGroups[g].replace(/^\p{Lu}(?!\p{Lu})/u, (x) => x.toLowerCase());

export type Part = 'profile' | 'indicators' | 'problems' | 'reports' | 'votes' | 'promises' | 'direction' | 'group';
/** Parts that count, and show, only once the visitor asks for them. */
export const isExtra = (k: Part) => k === 'votes' || k === 'promises' || k === 'direction' || k === 'group';
/** What a part is made of, each with a weight of its own inside it. */
export type CaseKind = 'convicted' | 'investigation' | 'audit' | 'no-process';
/** The most points one report gives a policy, and the step the visitor may change them by. */
export const PER_REPORT = 3, REPORT_STEP = 0.5;
/** Who wrote a report, and what it does for a policy: the types and the point columns of burimet.csv. */
export type Author = 'klsh' | 'institucion-vendas' | 'institut-vendas' | 'institut-nderkombetar' | 'organizate-zhvillimi' | 'banke';
export type Back = 'mbeshtet' | 'kerkon';
export type ReportPoints = `${Author}:${Back}`;
export type Weight = 'profile' | 'indicators' | 'problems' | 'reports' | 'votes' | 'promises' | 'general' | 'osm' | CaseKind | ReportPoints | 'national' | 'similar' | Leaning | GroupWeight;
/** A social group the visitor puts first: 100, or 0 as at the start. */
export type GroupWeight = `grup-${SocialGroup}`;
export const groupWeight = (g: SocialGroup): GroupWeight => `grup-${g}`;
/** In %; the points of the reports as they are, up to PER_REPORT. */
export type Weights = Record<Weight, number>;

export const leanings: Record<Leaning, string> = { majtas: 'Majtas', qender: 'Në qendër', gjelber: 'I gjelbër', djathtas: 'Djathtas', tjeter: 'Tjetër' };
export const backs: Record<Back, string> = { mbeshtet: 'E mbështet', kerkon: 'E kërkon' };
/** The points of a report by who wrote it, when it supports a policy and when it asks for it: burimet.csv, checked in studimet.ts. */
export const authors: Record<Author, { name: string; points: Record<Back, number> }> = {
  klsh: { name: 'KLSH', points: { mbeshtet: 1.5, kerkon: 3 } },
  'institucion-vendas': { name: 'Institucione shqiptare dhe ministri', points: { mbeshtet: 1, kerkon: 2 } },
  'institut-vendas': { name: 'Institute shqiptare', points: { mbeshtet: 1, kerkon: 2 } },
  'institut-nderkombetar': { name: 'Institute ose organizata ndërkombëtare', points: { mbeshtet: 1.5, kerkon: 2 } },
  'organizate-zhvillimi': { name: 'Organizata ndërkombëtare zhvillimi', points: { mbeshtet: 0.5, kerkon: 1.5 } },
  banke: { name: 'Banka', points: { mbeshtet: 0.5, kerkon: 1 } },
};
const reportPoints = (Object.keys(authors) as Author[]).flatMap((a) => (Object.keys(backs) as Back[]).map((b) => ({ key: `${a}:${b}` as ReportPoints, name: `${authors[a].name} (${backs[b].toLowerCase()})`, points: authors[a].points[b] })));
/** The names of the weights, as the pages say them. */
export const weightNames: Record<Weight, string> = {
  profile: 'Profili', general: 'Politika për çdo bashki', indicators: 'Treguesit', osm: 'OpenStreetMap',
  problems: 'Problematikat', convicted: 'Me dënime', investigation: 'Në hetim ose gjykim', audit: 'Gjetje auditimi', 'no-process': 'Pa proces penal',
  reports: 'Raportet', ...(Object.fromEntries(reportPoints.map((r) => [r.key, r.name])) as Record<ReportPoints, string>), national: 'Raporte për gjithë vendin',
  votes: 'Votat', promises: 'Premtimet',
  similar: 'Politika të ngjashme',
  ...leanings,
  ...(Object.fromEntries(socialGroupKeys.map((g) => [groupWeight(g), `përparësi: ${socialGroups[g]}`])) as Record<GroupWeight, string>),
};
export const leaningKeys = Object.keys(leanings) as Leaning[];

/** The shares start whole and the visitor only turns them down, but the votes and the promises start at 0: they count only for who asks; the points of the reports go both ways, up to PER_REPORT. Directions that weigh the same are neutral: the side then gives no points. */
export const weightKeys = Object.keys(weightNames) as Weight[];
export const standard = { ...Object.fromEntries(weightKeys.map((k) => [k, 100])), votes: 0, promises: 0, ...Object.fromEntries(reportPoints.map((r) => [r.key, r.points])), ...Object.fromEntries(socialGroupKeys.map((g) => [groupWeight(g), 0])) } as Weights;
export const STEP = 10;
/** Whether it is points and not a share. */
export const isPoints = (k: Weight): k is ReportPoints => k.includes(':');
/** Whether it is a group, chosen or not, and not a share. */
export const isGroup = (k: Weight): k is GroupWeight => k.startsWith('grup-');
/** The groups the visitor puts first. */
export const chosenGroups = (w: Weights) => socialGroupKeys.filter((g) => w[groupWeight(g)]);
export const allowed = (k: Weight, v: unknown): v is number => Number.isFinite(v) && (v as number) >= 0 && (isGroup(k) ? v === 0 || v === 100 : isPoints(k) ? (v as number) <= PER_REPORT && (v as number) % REPORT_STEP === 0 : (v as number) <= 100 && (v as number) % STEP === 0);
/** What a need that only OpenStreetMap shows is worth, beside one an institution measures, before the visitor's weight: ON_MAP in scoring.py. */
const ON_MAP = 0.5;
/** Points of a documented case, and what a report on the whole country is worth beside one on this bashki: PER_CASE and NATIONAL there. */
const PER_CASE = 5, NATIONAL = 0.5;

/** The most points of a part, and of the profile, which has fewer: PART and PROFILE in scoring.py. */
export const PART = 10, PROFILE = 5;
export const partMost = (k: Part) => (k === 'profile' ? PROFILE : PART);
/** What a policy gets for each chosen social group it puts first, up to PART together, where the group is as large as in the median bashki. */
export const PER_GROUP = 2.5;
/** How far the size of the group in the bashki moves these points: never under half, never over one and a half. */
export const GROUP_RANGE = [0.5, 1.5] as const;
/** The points of a group in a bashki, to one decimal: PER_GROUP by its figure beside the median one; without a figure PER_GROUP as it is. */
export const groupPoints = (here?: number, median?: number) =>
  here === undefined || !median ? PER_GROUP : Math.round(10 * PER_GROUP * Math.min(GROUP_RANGE[1], Math.max(GROUP_RANGE[0], here / median))) / 10;

/** What came of a promise of an elected candidate: Faktoje's verdict or, when nobody checked it, a need that was still strong while they were in office. */
export type Outcome = 'jo' | 'nevoja' | 'pjeserisht' | 'po';
/** The points each gives the policy: what was not done gains, what was done loses. The need is a sign and no proof, so it is worth half; kept in part is in the middle. */
export const PROMISE: Record<Outcome, number> = { jo: PART, nevoja: PART / 2, pjeserisht: 0, po: -PART };
/** The points of a policy by the promises of those elected here: their mean, to one decimal; null when nothing is known of any. */
export const promisePoints = (outcomes: Outcome[]) => (outcomes.length ? Math.round((10 * outcomes.reduce((n, o) => n + PROMISE[o], 0)) / outcomes.length) / 10 : null);

/** What the points of one policy are counted from. */
export interface Points {
  profile: number; /** Made for no kind of bashki in particular. */ general: boolean;
  /** Documented cases here by status, and how many institutions back it by type and by what their reports do ("klsh:kerkon+mbeshtet"): on this bashki, on the whole country. */
  cases: Partial<Record<CaseKind, number>>; reports: Record<string, [here: number, country: number]>;
  /** By the share of the votes here that the groups it reaches have, PART when it is for everyone; null when nobody counts its groups. Counts only once the visitor asks for it. */
  votes: number | null;
  /** By what came of it where someone was elected here with it (promisePoints), from -PART to PART; null when nothing is known. Counts only once the visitor asks for it. */
  promises: number | null;
  /** The strongest need an institution measures, and the strongest that only OpenStreetMap shows, before its weight. */
  measured?: number; mapped?: number;
  /** Per direction, by how many of its party lists propose the policy in Europe; out of PART. */
  sides: Partial<Record<Leaning, number>>;
  /** The social groups it puts first (grupet.csv), each with what it is worth in this bashki once chosen (groupPoints). */
  groups: Partial<Record<SocialGroup, number>>;
  /** What makes it like another one: the services it is about, and the need it answers, by what shows it. */
  services: string[]; needs: { measured?: string; mapped?: string };
  /** The problem it answers first, as `lead` in adapt.py: the programme has one place for each. */
  problem?: string;
  /** The policy it contradicts (`perjashton`). */
  excludes?: string;
  /** The policies much like it, with which it shares a place (`grupi`). */
  group?: string;
  /** Its number in the order of the steps of adapt.py: 1 to 10 the places of the programme, then what would come next. None for what the rules exclude. */
  order?: number;
  /** What it gives of the things this kind of bashki must have: the programme always keeps a place for each. */
  serves: string[];
}
export interface Result {
  /** Out of partMost() each (the promises can also take away as many), before their weight; null without a figure. */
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
  // The chosen groups are one part too: each one the policy puts first adds its points in this bashki.
  const groups = chosenGroups(w);
  const parts = {
    profile: p.general ? (p.profile * w.general) / 100 : p.profile, indicators: need === undefined ? null : Math.floor(need + 0.5), 
    problems: Math.min(PART, (PER_CASE * Object.entries(p.cases).reduce((n, [k, x]) => n + x * w[k as CaseKind], 0)) / 100),
    reports: Math.min(PART, Math.floor(Object.entries(p.reports).reduce((n, [k, [here, country]]) => n + worth(k, w) * (here + (NATIONAL * country * w.national) / 100), 0) + 0.5)),
    votes: p.votes, promises: p.promises,
    direction: side ? Math.round(match / top) : null,
    group: groups.length ? Math.min(PART, groups.reduce((n, g) => n + (p.groups[g] ?? 0), 0)) : null,
  };
  const share = shares(w);
  const keys = Object.keys(share) as Part[];
  const weighted = Object.fromEntries(keys.map((k) => [k, parts[k] === null ? null : (share[k] * parts[k]!) / 100])) as Record<Part, number | null>;
  return { parts, weighted, share, from, total: keys.reduce((n, k) => n + share[k] * (parts[k] ?? 0), 0) / 100, max: keys.reduce((n, k) => n + partMost(k) * share[k], 0) / 100 };
}

/** How much each part counts, in %. The directions weigh as much as they differ, and the groups are whole once one is chosen. */
export function shares(w: Weights): Record<Part, number> {
  const own = leaningKeys.map((k) => w[k]);
  return { profile: w.profile, indicators: w.indicators, problems: w.problems, reports: w.reports, votes: w.votes, promises: w.promises, direction: Math.max(...own) - Math.min(...own), group: chosenGroups(w).length ? 100 : 0 };
}
/** What a weight inside a part gives at most when both are whole: a policy for any bashki, a need only the map shows, one case, one report on the whole country. */
const inner: Partial<Record<Weight, { of: Part; most: number }>> = {
  general: { of: 'profile', most: PROFILE / 2 }, osm: { of: 'indicators', most: PART * ON_MAP }, national: { of: 'reports', most: PER_REPORT * NATIONAL },
  ...Object.fromEntries((['convicted', 'investigation', 'audit', 'no-process'] as const).map((k) => [k, { of: 'problems', most: PER_CASE }])),
};
/** The most points a policy can get through a weight, as the others stand; undefined for those that are a share of something else (directions, alike policies) or no slider. */
export function mostPoints(k: Weight, w: Weights): number | undefined {
  const part = inner[k];
  if (part) return (part.most * w[k] * w[part.of]) / 10000;
  return k !== 'similar' && Object.hasOwn(shares(w), k) ? (partMost(k as Part) * w[k]) / 100 : undefined;
}
/** Points as the pages write them: “7,5”. */
export const inPoints = (n: number) => String(Math.round(100 * n) / 100).replace('.', ',');
/** A weight as the pages write it. */
export const say = (k: Weight, w: Weights) => {
  const most = mostPoints(k, w);
  return isGroup(k) ? '' : isPoints(k) ? `${inPoints(w[k])} pikë` : most === undefined ? `${w[k]}%` : `${inPoints(most)} pikë`;
};

export interface Chosen<T> {
  chosen: { row: T; result: Result; /** The policy of its group whose place it shares. */ with?: string }[];
  /** Policies whose points were enough, left out for one already chosen: like it, or against it. */
  passed: Map<string, { id: string; against: boolean }>;
}
/** How many places in the order one point is worth: with 2, turning a weight down by one step changes about 2% of the programmes at most, all the way down 7 to 27%. */
const PLACES_PER_POINT = 2;
/** Whether two policies are for the same place: the same first problem, or the same group. */
export const alikeTo = (a: { points: Points }, b: { points: Points }) => (!!a.points.problem && a.points.problem === b.points.problem) || (!!a.points.group && a.points.group === b.points.group);
/**
 * The policies suggested with the visitor's own weights: up to `n` places. They start from the order in which the steps of adapt.py take them (`order`), and
 * each moves up or down by the points it gains or loses with these weights, so a small change moves little and none gives the programme itself
 * (checked in src/pages/data/pikezimi.json.ts). The totals are first brought to the same scale: turning everything down alike changes nothing.
 * The points of the chosen groups and of the promises are added after that, as they are: only the policies that serve a group, or that someone was elected with here, move by them.
 * A place goes to the policy with most points among those for the same problem, or of the same group: one left out that now has more than the one holding the
 * place takes it, and those that were there share it (maintainer, 30 December 2026). So nothing with fewer points stands in for one with more.
 * As in the steps, a place is kept for each thing the kind of bashki must have, two policies that contradict each other never go together, and one of the
 * same group as a chosen policy (`grupi`) joins it and takes no place of its own. A policy like one already chosen (same service or same need) keeps
 * only `similar` of its points, again for each one it is like; at 0% it is not accepted. Level ones keep the order they come in.
 */
export function choose<T extends { id: string; points: Points }>(rows: T[], w: Weights, n: number): Chosen<T> {
  const all = rows.filter((row) => row.points.order !== undefined).map((row) => {
    const result = score(row.points, w), need = result.from && row.points.needs[result.from], usual = score(row.points, standard);
    return { row, result, usual, like: [...row.points.services, ...(need ? [`nevoja:${need}`] : [])] };
  });
  type Row = (typeof all)[number];
  const chosen: (Row & { with?: string; /** It took the place of one with fewer points. */ took?: boolean })[] = [];
  const against = (a: T, b: T) => a.points.excludes === b.id || b.points.excludes === a.id;
  const alike = (x: Row) => chosen.filter((c) => c.like.some((k) => x.like.includes(k)));
  const leadOf = ({ row: { points: { group } } }: Row) => (group ? chosen.find((c) => !c.with && c.row.points.group === group) : undefined);
  /** The points it gains or loses, on the scale of the standard ones; the groups and the promises are extra, outside the scale. */
  const gain = ({ result: r, usual }: Row, keeps: number) => {
    const extra = (r.weighted.group ?? 0) + (r.weighted.promises ?? 0), max = r.max - (PART * (r.share.group + r.share.promises)) / 100;
    return max ? keeps * (((r.total - extra) * usual.max) / max + extra) - usual.total : keeps * extra;
  };
  /** Where it stands now: the lower the better. */
  const place = (x: Row, keeps = 1) => x.row.points.order! - PLACES_PER_POINT * gain(x, keeps);
  const must = new Set(all.flatMap((x) => x.row.points.serves));
  let last = 0;
  for (;;) {
    const free = n - chosen.filter((c) => !c.with).length, unmet = [...must].filter((k) => !chosen.some((c) => c.row.points.serves.includes(k)));
    const find = (suits: (x: Row) => boolean) => {
      let best: Row | undefined, first = Infinity;
      for (const x of all) {
        if (chosen.some((c) => c.row === x.row || against(c.row, x.row)) || !suits(x)) continue;
        const keeps = (w.similar / 100) ** alike(x).length, at = place(x, keeps);
        if (keeps && at < first) { best = x; first = at; }
      }
      return best && { best, at: first };
    };
    // once full, only what shares a place and stands as high as the last one in
    const found = free <= 0 ? find((x) => !!leadOf(x)) : (free <= unmet.length ? find((x) => x.row.points.serves.some((k) => unmet.includes(k))) : undefined) ?? find(() => true);
    if (!found || (free <= 0 && found.at >= last + 1)) break;
    const lead = leadOf(found.best);
    chosen.push(lead ? { ...found.best, with: lead.row.id } : found.best);
    last = Math.max(last, found.at);
  }
  // in a shared place the one with most points leads; with the standard weights the steps have decided
  if (!isStandard(w)) for (const lead of chosen.filter((c) => !c.with)) {
    const best = chosen.filter((c) => c.with === lead.row.id).reduce((a, b) => (Math.round(100 * b.result.total) > Math.round(100 * a.result.total) ? b : a), lead);
    if (best === lead) continue;
    for (const c of chosen) if (c === lead || c.with === lead.row.id) c.with = best.row.id;
    best.with = undefined;
  }
  // the highest left out for each place: with more points than its leader it takes the lead, and the others share the place with it
  const total = (x: Row) => Math.round(100 * x.result.total);
  for (const x of [...all].sort((a, b) => total(b) - total(a) || a.row.points.order! - b.row.points.order!)) {
    if (chosen.some((c) => c.row === x.row || against(c.row, x.row))) continue;
    const mates = chosen.filter((c) => !c.with && alikeTo(x.row, c.row)).sort((a, b) => total(b) - total(a)), lead = mates[0];
    if (!lead || lead.took || total(x) <= total(lead)) continue;
    const own = chosen.filter((c) => c === lead || c.with === lead.row.id);
    if (w.similar) for (const c of own) c.with = x.row.id;
    else for (const c of own) chosen.splice(chosen.indexOf(c), 1);
    chosen.push({ ...x, took: true });
  }
  const passed: Chosen<T>['passed'] = new Map();
  for (const x of [...all].sort((a, b) => place(a) - place(b)).slice(0, n)) if (!chosen.some((c) => c.row === x.row)) {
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
