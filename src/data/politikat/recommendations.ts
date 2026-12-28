/**
 * How each recommendation of the catalogue (./catalogue.ts) scored for a city, and the city's program. Computed by the
 * Python analysis (scripts/local_elections/programme.py, `npm run analysis`) into
 * data/generated/analysis/programme.json; this file only reads it and gives it the site's words.
 *
 * Every recommendation has two separate scores, 0–100, never merged into one:
 *
 *   - priority: how much the city needs it. Open data (`need`), the expert panel (the Vlerësimet tab of the sheet) and,
 *     later, the resident survey; each weighted by `weights.priority`, over the components that exist.
 *   - feasibility: how realistic it is in one mandate: who holds the competence, the cost against the size of the
 *     city, the time it takes; blended with the experts' judgement where there is one.
 *
 * Weights and thresholds are in scripts/local_elections/countries/albania/programme.toml and documented on
 * /metodologjia/#nderhyrjet. Change them there and on the page together.
 */
import spec from '../../../data/generated/analysis/spec.json' with { type: 'json' };
import programme from '../../../data/generated/analysis/programme.json' with { type: 'json' };
import { cityData, type City, type Unit } from '../bashkite/cities.ts';
import type { PillarKey } from '../treguesit/pillars.ts';
import { assessmentsOf, type Assessment } from '../../editorial/index.ts';
import { recommendations, type Recommendation } from './catalogue.ts';

export * from './catalogue.ts';

/** The weights the analysis used (programme.toml); shown on the methodology pages. */
export const weights = spec.weights;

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

/** One row of programme.json, as the analysis wrote it. */
interface Row extends Omit<Scored, 'rec' | 'units' | 'experts'> {
  id: string;
  units: string[];
  experts: Omit<ExpertView, 'list' | 'field'> & { field: ExpertView['field'] | null };
  tier: Tier | null;
  /** The order the program picked it in (0–5), null when it stayed in the catalogue. */
  pick: number | null;
  filler: boolean | null;
}
const rows = programme as unknown as Record<string, Row[]>;
const byId = new Map(recommendations.map((r) => [r.id, r]));
const picks = new WeakMap<Scored, Row>();

/** The scored catalogue for a city, highest priority first. */
export function scoreCity(city: City): Scored[] {
  const list = rows[city.slug];
  if (!list) throw new Error(`No programme for ${city.slug}: run npm run analysis`);
  const units = new Map(cityData(city.slug).units.map((u) => [u.slug, u]));
  const assessed = assessmentsOf(city.slug);
  return list.map((row) => {
    const s: Scored = {
      rec: byId.get(row.id)!, priority: row.priority, components: row.components, feasibility: row.feasibility,
      feasibilityModel: row.feasibilityModel, feasibilityParts: row.feasibilityParts, quadrant: row.quadrant,
      lowConfidence: row.lowConfidence, basis: row.basis, units: row.units.map((u) => units.get(u)!),
      experts: { ...row.experts, field: row.experts.field ?? undefined, list: (assessed.get(row.id) ?? []).filter((a) => a.status === 'final') },
    };
    picks.set(s, row);
    return s;
  });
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
 * The city's program, as the analysis picked it: the top 3 recommendations are the musts, the next 3 the second
 * priority, the rest stay in the catalogue. Candidates have an open-data priority of at least `minPriority` and no
 * map-gap flag; they are picked one by one by `rankOf`, minus `domainPenalty` for each pick already in the same domain,
 * so the six spread over domains. When fewer than six qualify, the tiers are filled with map-gap recommendations, then
 * governance ones, marked as fillers. A need below the floor never enters the program.
 */
export function programTiers(scored: Scored[]): { must: Tiered[]; second: Tiered[]; others: Tiered[] } {
  const picked = scored.filter((s) => picks.get(s)?.tier).sort((a, b) => picks.get(a)!.pick! - picks.get(b)!.pick!)
    .map((s): Tiered => ({ ...s, tier: picks.get(s)!.tier!, filler: picks.get(s)!.filler || undefined }));
  return {
    must: picked.filter((s) => s.tier === 'must'),
    second: picked.filter((s) => s.tier === 'second'),
    others: scored.filter((s) => !picks.get(s)?.tier),
  };
}

/** The coverage-based recommendation for a pillar in a unit of this kind, if the catalogue has one. */
export const recFor = (p: PillarKey, kind: Unit['kind']) =>
  recommendations.find((r) => r.domain === p && !r.need && r.scope === kind)
  ?? recommendations.find((r) => r.domain === p && !r.need && r.scope === 'all');
