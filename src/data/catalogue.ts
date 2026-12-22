/**
 * The catalogue of possible interventions (rekomandimet), the European frameworks they rest on, the Flamingo
 * principles and the expertise they need. The data is the country spec, written in
 * scripts/local_elections/countries/albania/programme.toml and exported by `npm run analysis` to
 * data/generated/analysis/spec.json: edit the TOML, not this file. This file only gives it types.
 * How each recommendation is scored for a city (in Python, scripts/local_elections/programme.py) is read by
 * ./recommendations.ts.
 */
import spec from '../../data/generated/analysis/spec.json' with { type: 'json' };
import { pillars, type PillarKey } from './pillars.ts';
import type { GroupKey } from './groups.ts';

// ---------------------------------------------------------------------------------------------- EU frameworks

export type FrameworkKey = 'coe12' | 'charter' | 'eqi' | 'qol' | 'eurostat' | 'sigma' | 'procurement' | 'oecd' | 'ecReport' | 'floods' | 'eia' | 'aarhus' | 'nature' | 'bern';

export interface Framework { short: string; name: string; url: string; by: string }

export const frameworks = spec.frameworks as Record<FrameworkKey, Framework>;

/** The Council of Europe's 12 Principles of Good Democratic Governance, numbered as in the source. */
export const principles = Object.fromEntries(Object.entries(spec.principles).map(([k, v]) => [Number(k), v])) as Record<number, string>;

// ---------------------------------------------------------------------------------------------- Flamingo

/**
 * What the Flamingo Revolution asks for, as it applies to a local programme. Drawn from its demands (/flamingot/#kerkesat):
 * the national ones (the government's resignation, a new constitution) are not a bashkia's to deliver, so a point is
 * Flamingo-friendly when it serves at least one of these. Every point, standard or local, names at least one, and at
 * least one EU framework: a point that fails either does not enter the programme.
 */
export type FlamingoKey = 'mjedisi' | 'transparenca' | 'llogaridhenia' | 'barazia' | 'pjesemarrja' | 'sherbimet';
export const flamingoPrinciples = spec.flamingoPrinciples as Record<FlamingoKey, { label: string; hint: string }>;
export const flamingoKeys = Object.keys(flamingoPrinciples) as FlamingoKey[];
export const frameworkKeys = Object.keys(frameworks) as FrameworkKey[];

// ---------------------------------------------------------------------------------------------- expertise

/**
 * The kind of expertise a point needs before it makes sense: who can judge its need, cost and design. Shown as tags on
 * every point, so an expert finds the points they can assess (the Vlerësimet tab, /ekspertet/).
 */
export type ExpertiseKey =
  | 'arsim' | 'shendetesi' | 'urbanistike' | 'arkitekture' | 'inxhinieri' | 'hidraulike' | 'transport' | 'mjedis'
  | 'kulture' | 'sociale' | 'financa' | 'prokurim' | 'auditim' | 'juridik' | 'administrate' | 'te-dhena' | 'pjesemarrje' | 'ekonomi';
export const expertiseAreas = spec.expertiseAreas as Record<ExpertiseKey, string>;
export const expertiseKeys = Object.keys(expertiseAreas) as ExpertiseKey[];

// ---------------------------------------------------------------------------------------------- catalogue

/** Who can deliver it, under Law 139/2015 on local self-government. */
export type Competence = 'vendore' | 'e-ndarë' | 'qendrore';
export const competences = spec.competences as Record<Competence, { label: string; score: number }>;

/** Order of magnitude of the investment: 1 under €200k, 2 €200k–2M, 3 over €2M. Rough bands, to be costed by experts. */
export type CostBand = 1 | 2 | 3;
export const costLabels = spec.costLabels as unknown as Record<CostBand, string>;

export type Domain = PillarKey | 'qeverisja' | 'ekonomia';
/** Domains that are not a service on the map, so no coverage gap is measured for them. */
export const mapless = (d: Domain): d is 'qeverisja' | 'ekonomia' => (spec.mapless as string[]).includes(d);
/** How a domain is named and coloured on the site. */
export const domainInfo = (d: Domain): { label: string; color: string } =>
  d === 'qeverisja' ? { label: 'Qeverisja e mirë', color: 'var(--ink)' }
  : d === 'ekonomia' ? { label: 'Ekonomia vendore', color: '#178f8f' }
  : { label: pillars[d].label, color: pillars[d].color };

export interface Recommendation {
  id: string;
  domain: Domain;
  /** The basic of the Flamingo plan it belongs to (src/data/groups.ts). */
  group: GroupKey;
  title: string;
  body: string;
  /** Which units it is for: rural, urban, or every unit. */
  scope: 'rural' | 'urban' | 'all';
  /** Target coverage (%) the program sets for the pillar; the gap below it is the open-data need. */
  target?: number;
  /** How the open-data need is computed when it is not the coverage gap below `target` (programme.toml, `need`). */
  need?: 'metric_percentile' | 'share_units_without';
  /** The need is already a rank among the 61 cities: used as the priority as is, without the relative component. */
  ranked?: boolean;
  /** What the open-data need is based on, in words. */
  basis: string;
  competence: Competence;
  cost: CostBand;
  /** Months from decision to a working service. */
  months: number;
  frameworks: FrameworkKey[];
  /** The Flamingo principles it serves (see flamingoPrinciples). */
  flamingo: FlamingoKey[];
  /** The expertise needed to judge it (see expertiseAreas), most needed first. */
  expertise: ExpertiseKey[];
  /** CoE principle numbers. */
  principles: number[];
  /** What the expert panel and the survey must establish before it becomes a commitment. */
  evidence: { expert: string; survey: string };
  /** Not yet reviewed by the team and the expert panel: shown with a "Draft" tag. */
  draft?: boolean;
  /** One of the few points its group (F1–F3) leads with: listed first on Rekomandimet. */
  focus?: boolean;
}

export const recommendations = spec.recommendations as Recommendation[];

/** Every recommendation id, for the sheet's dropdown and to check rows against. */
export const recommendationIds = recommendations.map((r) => r.id);
