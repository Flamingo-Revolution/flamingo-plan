/**
 * How each recommendation of the catalogue (./catalogue.ts) is scored for a city, and how the city's program is picked.
 *
 * Every recommendation gets two separate scores, 0–100, never merged into one:
 *
 *   - priority: how much the city needs it. Open data (`need`), the expert panel (the Vlerësimet tab of the sheet) and,
 *     later, the resident survey; each weighted by `weights.priority`, over the components that exist.
 *   - feasibility: how realistic it is in one mandate: who holds the competence, the cost against the size of the
 *     city, the time it takes; blended with the experts' judgement where there is one.
 *
 * Weights and thresholds are provisional and documented on /metodologjia/koncepti/#nderhyrjet. Change them there and here
 * together.
 */
import { cities, cityData, type City, type Unit } from './cities.ts';
import type { PillarKey } from './pillars.ts';
import { educationStatsByCity, educationStatsOf } from './instat.ts';
import { censusPopulation2023 } from './population.ts';
import { assessmentsOf, type Assessment } from '../editorial/index.ts';
import { competences, percentile, recommendations, type CostBand, type Ctx, type Recommendation } from './catalogue.ts';

export * from './catalogue.ts';

// ---------------------------------------------------------------------------------------------- scoring

/** Provisional weights; documented on /metodologjia/koncepti/#nderhyrjet. */
export const weights = {
  /** Open-data need: absolute gap to the target vs. the city's position among the 61. */
  need: { absolute: 0.5, relative: 0.5 },
  /** Final priority once all three streams exist. Only `data` is computed today. */
  priority: { data: 0.4, expert: 0.35, survey: 0.25 },
  /**
   * Expert scores (1–5, the Vlerësimet tab) become 0–100 as (median − 1) × 25. `feasibilityShare`: their weight
   * against the computed feasibility. `disagree`: a spread of scores (max − min) from which the disagreement is shown.
   * `minRaters`: scores count only once this many experts have given one (the second review the methodology asks for);
   * a field check counts on its own, being a fact rather than a judgement.
   */
  expert: { feasibilityShare: 0.5, disagree: 2, minRaters: 2 },
  feasibility: { competence: 0.4, affordability: 0.35, time: 0.25 },
  /** Thresholds that split the priority × feasibility matrix. */
  split: { priority: 60, feasibility: 60 },
  /** Program tiers: how need and feasibility rank the candidates, and how many go in each tier. */
  tier: { priority: 0.65, feasibility: 0.35, size: 3, minPriority: 15, domainPenalty: 15 },
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const classSizes = [...educationStatsByCity.values()].map((s) => s.classSizeNineYear).filter(Number.isFinite);

const inScope = (r: Recommendation, units: Unit[]) =>
  units.filter((u) => u.homes >= 50 && (r.scope === 'all' || u.kind === r.scope));

/** Homes-weighted gap below the target in the units the recommendation is for, 0–1; null when no unit is in scope. */
function coverageGap(r: Recommendation, units: Unit[]) {
  if (r.domain === 'qeverisja' || r.target == null) return null;
  const list = inScope(r, units);
  const homes = list.reduce((s, u) => s + u.homes, 0);
  if (!homes) return null;
  const p = r.domain;
  return list.reduce((s, u) => s + u.homes * clamp((r.target! - u.access[p]) / r.target!), 0) / homes;
}

const ctxOf = (city: City): Ctx => ({
  city, units: cityData(city.slug).units, population: censusPopulation2023[city.slug] ?? city.population?.value ?? 0,
  classSize: educationStatsOf(city.slug)?.classSizeNineYear, classSizes,
});

const absoluteNeed = (r: Recommendation, ctx: Ctx) => (r.need ? r.need(ctx) : coverageGap(r, ctx.units));

/** The absolute need of each recommendation in every city, computed once, for the relative component. */
const national = new Map<string, number[]>();
for (const r of recommendations) {
  national.set(r.id, cities.map((c) => absoluteNeed(r, ctxOf(c))).filter((x): x is number => x != null));
}

function affordability(cost: CostBand, population: number) {
  if (cost === 1) return 1;
  if (cost === 2) return population >= 30000 ? 0.8 : population >= 10000 ? 0.55 : 0.35;
  return population >= 100000 ? 0.6 : population >= 30000 ? 0.35 : 0.15;
}
const timeFit = (months: number) => (months <= 12 ? 1 : months <= 24 ? 0.75 : months <= 48 ? 0.45 : 0.2);

export type Quadrant = 'fillo' | 'pergatit' | 'verifiko' | 'shpejt' | 'pret';
export const quadrants: Record<Quadrant, { label: string; hint: string }> = {
  fillo: { label: 'Fillo në vitin e parë', hint: 'Nevojë e lartë, e realizueshme brenda mandatit.' },
  pergatit: { label: 'Përgatit dhe kërko partnerë', hint: 'Nevojë e lartë, por kërkon fonde, qeverinë ose kohë.' },
  verifiko: { label: 'Verifiko së pari', hint: 'Nevojë e lartë në hartë, por asnjë shërbim i këtij lloji nuk është hartëzuar: mungesa mund të jetë e hartës. Ekspertët e kontrollojnë në terren.' },
  shpejt: { label: 'E lehtë, jo urgjente', hint: 'E realizueshme shpejt, por nevoja është më e ulët.' },
  pret: { label: 'Jo tani', hint: 'Nevojë më e ulët dhe zbatim i vështirë.' },
};

/** What the expert panel said about one recommendation for one city. Only `final` rows count. */
export interface ExpertView {
  /** Final assessments, and how many more are still under review (draft). */
  list: Assessment[];
  pending: number;
  /** How many final scores there are for need and for feasibility, counted or not. */
  raters: { need: number; feasibility: number };
  /** Medians as 0–100, null with fewer than `weights.expert.minRaters` scores. */
  need: number | null;
  feasibility: number | null;
  /** Max − min of the need scores, on the 1–5 scale. */
  spread: number;
  disagree: boolean;
  /** Outcome of the field checks of a map gap: the majority; a tie leaves it open. */
  field?: 'konfirmuar' | 'nuk-konfirmohet';
}

export interface Scored {
  rec: Recommendation;
  /**
   * Priority 0–100 over the components that exist (open data, experts; the survey later), or null when none does
   * (a governance recommendation no expert has scored yet).
   */
  priority: number | null;
  /**
   * The parts, 0–100. `data`: the open-data priority (null when there is none, or when the field check found the gap was
   * the map's); `absolute`, `relative`: what it is made of (relative null for a ranked need); `expert`: the panel's need.
   */
  components: { data: number | null; absolute: number | null; relative: number | null; expert: number | null; survey: null };
  /** Feasibility 0–100, and the computed part before the experts' judgement is blended in. */
  feasibility: number;
  feasibilityModel: number;
  feasibilityParts: { competence: number; affordability: number; time: number };
  quadrant: Quadrant | null;
  /** The gap may be a hole in OpenStreetMap rather than a missing service, and no field check has settled it. */
  lowConfidence: boolean;
  experts: ExpertView;
  /** Units in scope, weakest first. */
  units: Unit[];
  basis: string;
}

const median = (xs: number[]) => {
  const a = [...xs].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};
const fromFive = (x: number) => Math.round((x - 1) * 25);

function expertView(list: Assessment[] = []): ExpertView {
  const final = list.filter((a) => a.status === 'final');
  const needs = final.flatMap((a) => (a.need != null ? [a.need] : []));
  const feas = final.flatMap((a) => (a.feasibility != null ? [a.feasibility] : []));
  const spread = needs.length > 1 ? Math.max(...needs) - Math.min(...needs) : 0;
  const yes = final.filter((a) => a.field === 'konfirmuar').length, no = final.filter((a) => a.field === 'nuk-konfirmohet').length;
  const enough = (xs: number[]) => xs.length >= weights.expert.minRaters;
  return {
    list: final, pending: list.length - final.length,
    raters: { need: needs.length, feasibility: feas.length },
    need: enough(needs) ? fromFive(median(needs)) : null,
    feasibility: enough(feas) ? fromFive(median(feas)) : null,
    spread, disagree: spread >= weights.expert.disagree,
    field: yes > no ? 'konfirmuar' : no > yes ? 'nuk-konfirmohet' : undefined,
  };
}

/** Weighted mean over the components that exist; null when none does. */
function combine(parts: { data: number | null; expert: number | null; survey: number | null }) {
  const w = weights.priority;
  const have = (Object.keys(parts) as (keyof typeof parts)[]).filter((k) => parts[k] != null);
  if (!have.length) return null;
  return Math.round(have.reduce((s, k) => s + w[k] * parts[k]!, 0) / have.reduce((s, k) => s + w[k], 0));
}

export function scoreCity(city: City): Scored[] {
  const ctx = ctxOf(city);
  const assessed = assessmentsOf(city.slug);
  return recommendations.flatMap((rec): Scored[] => {
    const scoped = inScope(rec, ctx.units);
    if (rec.scope !== 'all' && scoped.length === 0) return [];
    const experts = expertView(assessed.get(rec.id));
    const abs = absoluteNeed(rec, ctx);
    const rel = abs == null || rec.ranked ? null : percentile(abs, national.get(rec.id) ?? []);
    const computed = abs == null ? null
      : rec.ranked ? Math.round(100 * abs)
      : Math.round(100 * (weights.need.absolute * abs + weights.need.relative * (rel ?? 0)));
    // A field check that found the service in place means the measured gap was the map's: the data part is dropped.
    const refuted = experts.field === 'nuk-konfirmohet';
    const data = refuted ? null : computed;
    const priority = combine({ data, expert: experts.need, survey: null }) ?? (refuted ? 0 : null);
    const parts = { competence: competences[rec.competence].score, affordability: affordability(rec.cost, ctx.population), time: timeFit(rec.months) };
    const w = weights.feasibility;
    const feasibilityModel = Math.round(100 * (w.competence * parts.competence + w.affordability * parts.affordability + w.time * parts.time));
    const share = weights.expert.feasibilityShare;
    const feasibility = experts.feasibility == null ? feasibilityModel : Math.round((1 - share) * feasibilityModel + share * experts.feasibility);
    const p = rec.domain === 'qeverisja' ? null : rec.domain;
    const mapGap = p != null && !rec.need && scoped.length > 0 && scoped.every((u) => u.counts[p] === 0);
    const lowConfidence = mapGap && !experts.field;
    const s = weights.split;
    const quadrant: Quadrant | null = priority == null ? null
      : priority >= s.priority ? (lowConfidence ? 'verifiko' : feasibility >= s.feasibility ? 'fillo' : 'pergatit')
      : feasibility >= s.feasibility ? 'shpejt' : 'pret';
    // Where to start: the weakest units in scope, only where the need is the coverage of that pillar.
    const units = p && !rec.need ? scoped.filter((u) => u.access[p] < rec.target!).sort((a, b) => a.access[p] - b.access[p]).slice(0, 3)
      : rec.id === 'qendra-komunitare' ? scoped.filter((u) => u.counts.kulture === 0).sort((a, b) => b.homes - a.homes).slice(0, 3) : [];
    const basis = rec.basis.replace('{scope}', rec.scope === 'rural' ? 'në njësitë rurale' : rec.scope === 'urban' ? 'në qytet' : '').replace(/\s+/g, ' ');
    return [{
      rec, priority,
      components: { data, absolute: abs == null ? null : Math.round(100 * abs), relative: rel == null ? null : Math.round(100 * rel), expert: experts.need, survey: null },
      feasibility, feasibilityModel, feasibilityParts: parts, quadrant, lowConfidence, experts, units, basis,
    }];
  }).sort((a, b) => (b.priority ?? -1) - (a.priority ?? -1) || b.feasibility - a.feasibility);
}

// ---------------------------------------------------------------------------------------------- program tiers

export type Tier = 'must' | 'second';
export const tierLabels: Record<Tier, { label: string; hint: string }> = {
  must: { label: 'Domosdoshmëritë', hint: 'Tri ndërhyrjet me nevojën më të madhe dhe të realizueshme brenda mandatit.' },
  second: { label: 'Prioriteti i dytë', hint: 'Tri ndërhyrjet që vijnë menjëherë pas.' },
};

/** Rank used to pick the tiers: need first, feasibility second. */
export const rankOf = (s: Scored) => (s.priority == null ? 0 : weights.tier.priority * s.priority + weights.tier.feasibility * s.feasibility);

export interface Tiered extends Scored {
  tier?: Tier;
  /** Picked only to fill a tier, because too few recommendations had a verified, data-based need. */
  filler?: boolean;
}

/**
 * The city's program: the top 3 recommendations are the musts, the next 3 the second priority, the rest stay in the
 * catalogue. Candidates have an open-data priority of at least `minPriority` and no map-gap flag; they are picked one by
 * one by `rankOf`, minus `domainPenalty` for each pick already in the same domain, so the six spread over domains
 * without letting a weak recommendation pass a strong one. When fewer than six qualify, the tiers are filled with
 * map-gap recommendations, then governance ones, marked as fillers. A need below the floor never enters the program.
 */
export function programTiers(scored: Scored[]): { must: Tiered[]; second: Tiered[]; others: Tiered[] } {
  const { size, minPriority, domainPenalty } = weights.tier;
  const strong = (s: Scored) => s.priority != null && s.priority >= minPriority;
  const pools: [Scored[], boolean][] = [
    [scored.filter((s) => strong(s) && !s.lowConfidence), false],
    [scored.filter((s) => strong(s) && s.lowConfidence), true],
    [scored.filter((s) => s.priority == null), true],
  ];
  const picked: Tiered[] = [];
  const score = (s: Scored) => (s.priority == null ? s.feasibility : rankOf(s))
    - domainPenalty * picked.filter((p) => p.rec.domain === s.rec.domain).length;
  for (const [pool, filler] of pools) {
    const left = [...pool];
    while (left.length && picked.length < 2 * size) {
      left.sort((a, b) => score(b) - score(a) || b.feasibility - a.feasibility);
      picked.push({ ...left.shift()!, filler: filler || undefined });
    }
  }
  const must = picked.slice(0, size).map((s) => ({ ...s, tier: 'must' as const }));
  const second = picked.slice(size, 2 * size).map((s) => ({ ...s, tier: 'second' as const }));
  const ids = new Set(picked.map((p) => p.rec.id));
  return { must, second, others: scored.filter((s) => !ids.has(s.rec.id)) };
}

/** The coverage-based recommendation for a pillar in a unit of this kind, if the catalogue has one. */
export const recFor = (p: PillarKey, kind: Unit['kind']) =>
  recommendations.find((r) => r.domain === p && !r.need && r.scope === kind)
  ?? recommendations.find((r) => r.domain === p && !r.need && r.scope === 'all');
