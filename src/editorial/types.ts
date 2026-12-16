/**
 * The editorial layer: what the team writes per city, next to what the data computes. Every field is optional; a page
 * shows an "in preparation" state for what is missing. One file per city in src/editorial/cities/<slug>.ts.
 *
 * Status `draft` shows a "Draft" tag on the site. Set `final` once the team has agreed the text.
 */
import type { PillarKey } from '../data/pillars.ts';
import type { Quality, ServiceState } from '../data/quality.ts';
import type { ReportStatus } from '../data/reports.ts';
import type { Competence, CostBand, ExpertiseKey, FlamingoKey, FrameworkKey } from '../data/catalogue.ts';
import type { GroupKey } from '../data/groups.ts';

export type Status = 'draft' | 'final';

/** A public source: an article, a court or SPAK decision, an audit (KLSH) report, an official document. */
export interface Source { label: string; url: string; date?: string }

/** Someone running for mayor in 2027, or who governs the city today. */
export interface Candidate {
  /** Short key used to tie comparisons, elections, promises and scandals to this person: 'veliaj', 'ne'… */
  id: string;
  status: Status;
  /**
   * `ours`: the independent candidate of Plani27. `incumbent`: the mayor in office. `other`: everyone else running.
   * `former`: a former mayor or past candidate, kept for the history and the record of their party; not in the race.
   */
  side: 'ours' | 'incumbent' | 'other' | 'former';
  name: string;
  /** Party or coalition; leave out for an independent. */
  party?: string;
  /** What they do today: "Kryetar i Bashkisë", "Deputet", "Kandidat i pavarur"… */
  role: string;
  /** Whether they are confirmed for 2027 (registered with KQZ) or only expected to run. */
  running?: 'konfirmuar' | 'i-mundshëm' | 'nuk-kandidon';
  photo?: string;
  bio?: string;
  /** Offices held and earlier candidacies, newest first. Each fact with a source where it is not common knowledge. */
  career?: { years: string; role: string; sources?: Source[] }[];
  links?: Source[];
}

/** One topic, compared across candidates: positions keyed by candidate id. Missing ids show as "pa qëndrim publik". */
export interface Comparison { topic: string; positions: Record<string, string>; sources?: Source[] }

/** A past local election in this municipality, from KQZ results. */
export interface Election {
  year: number;
  /** Turnout in percent. */
  turnout?: number;
  results: { name: string; party?: string; share: number; votes?: number; /** A candidate id, if they run again. */ candidate?: string }[];
  note?: string;
  sources: [Source, ...Source[]];
}

/** A promise from a past campaign or mandate, and what became of it. */
export interface Pledge {
  status: Status;
  /** Candidate id of who made it. */
  by: string;
  title: string;
  /** When and where it was made: "Fushata 2023", "Buxheti 2024". */
  made: string;
  outcome: 'mbajtur' | 'pjesërisht' | 'pa-mbajtur' | 'në-proces';
  summary: string;
  sources: [Source, ...Source[]];
}

export interface Problem {
  status: Status;
  title: string;
  body: string;
  /** Unit slugs the problem is about, if not the whole city. */
  units?: string[];
  pillar?: PillarKey;
  sources?: Source[];
}

/**
 * A documented scandal. Only published with at least one source; describe what the source says, and its state
 * (investigation is not conviction).
 */
export interface Scandal {
  status: Status;
  title: string;
  date: string;
  summary: string;
  stage: 'raportim' | 'hetim' | 'akuzë' | 'gjykim' | 'vendim' | 'mbyllur';
  amount?: string;
  /** Candidate ids of the people the case is about, if any. */
  people?: string[];
  /** The party the case is counted against, when not the party of `people` (or there are no people). */
  party?: string;
  sources: [Source, ...Source[]];
}

/** Who governed the municipality for a period: from the local elections, by-elections, or an acting mayor. */
export interface Mandate {
  /** Year or date it began, and ended (none: still in office). */
  from: string;
  to?: string;
  /** The mayor; may be missing where the source gives only the winning party. */
  name?: string;
  /** Candidate id, if the person is in the Kandidatët tab. */
  candidate?: string;
  party?: string;
  /** How the mandate began: "Zgjedhjet vendore 2015", "Zgjedhjet e pjesshme 2022"… */
  how?: string;
  note?: string;
  sources: [Source, ...Source[]];
}

/**
 * A dated public event in the municipality that is not a scandal: an election or by-election, a resignation, a
 * dismissal, a court ruling about who governs. Shown on the national timeline; only published with a source URL.
 */
export interface CityEvent {
  status: Status;
  date: string;
  kind: 'zgjedhje' | 'dorëheqje' | 'shkarkim' | 'gjykatë' | 'tjetër';
  title: string;
  summary?: string;
  /** Candidate ids of the people the event is about, if any. */
  people?: string[];
  sources: [Source, ...Source[]];
}

export interface Commitment {
  status: Status;
  title: string;
  body: string;
  /** A measurable target, checked against the same metric at the end of the mandate. */
  target: string;
}

/** A concrete action in one unit: a kindergarten on a named plot, a bus line to a village… */
export interface Intervention {
  status: Status;
  title: string;
  body?: string;
  pillar?: PillarKey;
  /** Where, in words: a street, a village, a plot. */
  where?: string;
  cost?: string;
  when?: string;
}

/**
 * One expert's judgement of one recommendation of the catalogue (src/data/catalogue.ts) for one city, from the
 * Vlerësimet tab. Scores are 1–5. Only `final` rows count in the scores; `draft` rows are under review by the team.
 */
export interface Assessment {
  status: Status;
  /** Recommendation id. */
  rec: string;
  /** A code or a role ("arsim-01", "urbanist"), never a name: the tab is public. */
  by: string;
  /** How much the city needs it, 1 (not at all) to 5 (urgent). */
  need?: number;
  /** How realistic it is within the mandate, 1 (not) to 5 (fully). */
  feasibility?: number;
  /** For a gap measured on the map: whether a field check found the service really missing. */
  field?: 'konfirmuar' | 'nuk-konfirmohet';
  /** Why: what was seen, measured or read. Shown on the site. */
  note: string;
  /** When it was assessed, YYYY-MM-DD. */
  date?: string;
  sources?: Source[];
}

/**
 * A correction or a check of one service, from the Shërbimet tab: an OpenStreetMap service (`osm`) that is closed, does
 * not exist, sits elsewhere or is rated for quality, or a service missing from OpenStreetMap (no `osm`). Only what
 * differs from OpenStreetMap is kept.
 */
export interface ServiceEdit {
  /** node/123, way/456 or relation/789; missing for a service the team adds. */
  osm?: string;
  pillar?: PillarKey;
  name?: string;
  /** [lon, lat]. */
  at?: [number, number];
  /** Left out when it works. */
  state?: Exclude<ServiceState, 'funksionon'>;
  quality?: Quality;
  /** What is good or wrong about it: no heating, overcrowded, broken equipment… */
  note?: string;
  /** When it was checked, YYYY-MM-DD. */
  checked?: string;
  sources?: Source[];
}

/**
 * A citizen report the team has read and published, from the Raportimet tab of the reports workbook. Never carries the name or contact of who
 * sent it: those stay with the team, outside the public sheet.
 */
export interface CitizenReport {
  /** Stable id from the city, date and text, for links (/harta/#r-<id>). */
  id: string;
  status: ReportStatus;
  /** When it was sent, YYYY-MM-DD. */
  date: string;
  /** Values of reportCategories (src/data/reports.ts). */
  categories: string[];
  /** Unit slug, if known. */
  unit?: string;
  /** A street, neighbourhood or village, in words. */
  place?: string;
  /** [lon, lat], if the sender marked it on the map. */
  at?: [number, number];
  /** The report as published: the sender's words, without personal details. */
  text: string;
  link?: string;
  /** What the team or the municipality did about it. */
  response?: string;
  /** When the status or response last changed, YYYY-MM-DD. */
  updated?: string;
  /** An invented report from src/data/example-reports.ts, shown only while no real report is published. */
  example?: boolean;
}

/**
 * A point of the programme that only this city has (Durrës: the floods, the port), from the Pikat vendore tab. Shown on
 * the city's Programi page, where residents vote how well it fits; published only with a source URL, an EU framework and a
 * Flamingo principle.
 */
export interface LocalPoint {
  /** Unique in the city; /<city>/programi/#<id> opens it, and it is voted on as <city>:<id>. */
  id: string;
  status: Status;
  /** The basic of the Flamingo plan it belongs to (src/data/groups.ts). */
  group: GroupKey;
  title: string;
  /** What we commit to do. */
  body: string;
  /** Where things stand today, with figures and who says so. */
  situation: string;
  /** Measurable target for 2031. */
  target?: string;
  /** Unit slugs it concerns; none: the whole bashkia. */
  units?: string[];
  competence: Competence;
  cost: CostBand;
  months: number;
  /** At least one of each: the EU and Flamingo gates. */
  frameworks: [FrameworkKey, ...FrameworkKey[]];
  flamingo: [FlamingoKey, ...FlamingoKey[]];
  /** The expertise needed to judge it (expertiseAreas in src/data/catalogue.ts), most needed first. */
  expertise?: ExpertiseKey[];
  sources: [Source, ...Source[]];
}

export interface CityEditorial {
  /** One or two sentences that frame the city's situation, shown on Situata. */
  summary?: string;
  /** Everyone in the race and the mayor in office, shown on Kandidatët. */
  candidates?: Candidate[];
  comparison?: Comparison[];
  /** Past local elections, newest first. */
  elections?: Election[];
  /** Promises from past campaigns and mandates, and their outcome. */
  pledges?: Pledge[];
  problems?: Problem[];
  scandals?: Scandal[];
  /** Who governed the municipality since 2015, oldest first. */
  mandates?: Mandate[];
  /** Elections, resignations, dismissals and court rulings, newest first on the national timeline. */
  events?: CityEvent[];
  /** Replaces the national commitment for a pillar in this city. */
  program?: Partial<Record<PillarKey, Commitment>>;
  /** Commitments beyond the seven pillars (water, waste, roads…). */
  extra?: (Commitment & { id: string; label: string })[];
  /** Corrections and quality checks of the services on the map. */
  services?: ServiceEdit[];
  /** Published citizen reports. */
  reports?: CitizenReport[];
  /** Expert judgements of the recommendations for this city. */
  assessments?: Assessment[];
  /** Points of the programme for this city only (Pikat vendore tab). */
  local?: LocalPoint[];
  /** Interventions per unit slug. */
  units?: Record<string, { note?: string; interventions: Intervention[] }>;
}
