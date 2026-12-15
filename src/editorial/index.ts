/**
 * Loads the editorial content of each city and merges it with the national defaults. The plan (program, extra, unit
 * notes and interventions), expert assessments of the recommendations, candidates, scandals, events, mandates, pledges, problems, services and reports come from the
 * team's Google Sheet, downloaded to data/editorial/sheets.json by scripts/editorial.ts. The rest (summary, comparison, elections) is
 * still written in src/editorial/cities/<slug>.ts; for a field present in both, the sheet wins.
 */
import { program as national } from '../data/program.ts';
import { pillarKeys, type PillarKey } from '../data/pillars.ts';
import sheets from '../../data/editorial/sheets.json';
import { exampleReports } from '../data/example-reports.ts';
import { partsOf } from '../data/reform.ts';
import type { Assessment, Candidate, CitizenReport, CityEditorial, CityEvent, Commitment, Election, Intervention, Mandate, Pledge, Scandal, ServiceEdit, Source } from './types.ts';

export type * from './types.ts';

const files = import.meta.glob<{ default: CityEditorial }>('./cities/*.ts', { eager: true });
const bySlug = new Map(Object.entries(files).map(([path, mod]) => [path.replace(/^.*\/|\.ts$/g, ''), mod.default]));

const fromSheets = sheets as Record<string, CityEditorial>;

export const editorialOf = (slug: string): CityEditorial => ({ ...bySlug.get(slug), ...fromSheets[slug] });

/** The seven commitments for a city: its own where written, else the national text. */
export const programOf = (slug: string): Record<PillarKey, Commitment> =>
  Object.fromEntries(pillarKeys.map((k) => [k, editorialOf(slug).program?.[k] ?? national[k]])) as Record<PillarKey, Commitment>;

/** Scandals are shown only with at least one source that has a URL. */
/** A merged ("Plus") bashki of the 2026 reform has no record of its own yet: it shows those of the bashki it joins. */
const ofParts = <T,>(slug: string, f: (s: string) => T[]): T[] | undefined => { const p = partsOf(slug); return p.length ? p.flatMap(f) : undefined; };

export const scandalsOf = (slug: string): Scandal[] =>
  (ofParts(slug, (s) => editorialOf(s).scandals ?? []) ?? editorialOf(slug).scandals ?? []).filter((s) => s.sources?.some((x) => /^https?:\/\//.test(x.url))).sort((a, b) => b.date.localeCompare(a.date));

export const interventionsOf = (city: string, unit: string): { note?: string; interventions: Intervention[] } =>
  editorialOf(city).units?.[unit] ?? { interventions: [] };

/** Expert judgements of the recommendations for a city, from the Vlerësimet tab, by recommendation id. */
export const assessmentsOf = (slug: string): Map<string, Assessment[]> => {
  const by = new Map<string, Assessment[]>();
  for (const a of editorialOf(slug).assessments ?? []) by.set(a.rec, [...(by.get(a.rec) ?? []), a]);
  return by;
};

/** The team's corrections and quality checks of the services on the map. */
export const serviceEditsOf = (slug: string): ServiceEdit[] => ofParts(slug, (s) => editorialOf(s).services ?? []) ?? editorialOf(slug).services ?? [];

/** No report published yet: the map shows the examples, each labelled as one, until the first real one. */
const noRealReports = Object.values(fromSheets).every((e) => !e.reports?.length);
/** Published citizen reports of a city, newest first; the examples while none is published anywhere. */
export const reportsOf = (slug: string): CitizenReport[] =>
  [...(ofParts(slug, (s) => (noRealReports ? exampleReports[s] : editorialOf(s).reports) ?? []) ?? (noRealReports ? exampleReports[slug] : editorialOf(slug).reports) ?? [])].sort((a, b) => b.date.localeCompare(a.date));

export const stageLabels: Record<Scandal['stage'], string> = {
  raportim: 'Raportuar në media', hetim: 'Në hetim', akuzë: 'Akuzë e ngritur', gjykim: 'Në gjykim', vendim: 'Vendim gjykate', mbyllur: 'Mbyllur',
};

const sideOrder: Record<Candidate['side'], number> = { ours: 0, incumbent: 1, other: 2, former: 3 };

/** The core bashki of a merged one (Berat for Berat+), whose race and mayor it takes on; the slug itself otherwise. */
export const coreOf = (slug: string): string => partsOf(slug)[0] ?? slug;

/** Everyone in the Kandidatët tab for a city, former mayors included. A merged bashki (Berat+) takes those of its core (Berat). */
export const peopleOf = (slug: string): Candidate[] => editorialOf(slug).candidates ?? editorialOf(coreOf(slug)).candidates ?? [];

/** Former mayors and past candidates: kept for the history, not in the race. */
export const formerOf = (slug: string): Candidate[] => peopleOf(slug).filter((c) => c.side === 'former');

/** Candidates in display order: ours, the incumbent, then the others; those not running last. Former mayors are left out. */
export const candidatesOf = (slug: string): Candidate[] =>
  [...peopleOf(slug).filter((c) => c.side !== 'former')].sort((a, b) =>
    Number(a.running === 'nuk-kandidon') - Number(b.running === 'nuk-kandidon') || sideOrder[a.side] - sideOrder[b.side]);

/** Elections are shown only with a source URL, newest first. */
export const electionsOf = (slug: string): Election[] =>
  (editorialOf(slug).elections ?? []).filter((e) => e.sources?.some((x) => /^https?:\/\//.test(x.url))).sort((a, b) => b.year - a.year);

/** Pledges are shown only with a source URL. */
export const pledgesOf = (slug: string): Pledge[] =>
  (editorialOf(slug).pledges ?? []).filter((p) => p.sources?.some((x) => /^https?:\/\//.test(x.url)));

export const outcomeLabels: Record<Pledge['outcome'], string> = {
  mbajtur: 'E mbajtur', pjesërisht: 'Pjesërisht', 'pa-mbajtur': 'E pambajtur', 'në-proces': 'Në proces',
};
export const runningLabels: Record<NonNullable<Candidate['running']>, string> = {
  konfirmuar: 'Kandidaturë e konfirmuar', 'i-mundshëm': 'Kandidat i mundshëm', 'nuk-kandidon': 'Nuk kandidon',
};

/** Events are shown only with a source URL, newest first. */
export const eventsOf = (slug: string): CityEvent[] =>
  (editorialOf(slug).events ?? []).filter((e) => e.sources?.some((x) => /^https?:\/\//.test(x.url))).sort((a, b) => b.date.localeCompare(a.date));

export const eventLabels: Record<CityEvent['kind'], string> = {
  zgjedhje: 'Zgjedhje', dorëheqje: 'Dorëheqje', shkarkim: 'Shkarkim', gjykatë: 'Vendim gjykate', tjetër: 'Ngjarje',
};

/** The mayor in office, if the team has entered one. */
export const incumbentOf = (slug: string): Candidate | undefined => candidatesOf(slug).find((c) => c.side === 'incumbent');

/**
 * Who governs a bashki today. A merged one (Berat+) takes the mayor and party of its core (Berat); `mixed` lists the
 * parties of the mayors of all its old bashki when they differ, so the table can say the merger joins different sides.
 */
export function governanceOf(slug: string): { mayor?: Candidate; core?: string; mixed?: string[] } {
  const mayor = incumbentOf(slug), parts = partsOf(slug);
  if (!parts.length) return { mayor };
  const names = [...new Map(parts.map((s) => incumbentOf(s)?.party).filter((p): p is string => !!p).map((p) => [partyKey(p), partyName(p)])).values()];
  return { mayor, core: parts[0], mixed: names.length > 1 ? names : undefined };
}

/** One entry of the national timeline: a scandal or an event, with the city and the people it is about. */
export type TimelineItem = {
  city: string; date: string; title: string; summary?: string; status: Candidate['status']; sources: Source[];
  people: Candidate[];
} & ({ type: 'skandal'; stage: Scandal['stage']; amount?: string } | { type: 'ngjarje'; kind: CityEvent['kind'] });

/** Every published scandal and event of every city, newest first. */
export const timelineOf = (slugs: string[]): TimelineItem[] => slugs.flatMap((city) => {
  const byId = new Map(peopleOf(city).map((c) => [c.id, c]));
  const people = (ids?: string[]) => (ids ?? []).map((id) => byId.get(id)).filter((c): c is Candidate => !!c);
  return [
    ...scandalsOf(city).map((s): TimelineItem => ({ type: 'skandal', city, date: s.date, title: s.title, summary: s.summary, status: s.status, sources: s.sources, people: people(s.people), stage: s.stage, amount: s.amount })),
    ...eventsOf(city).map((e): TimelineItem => ({ type: 'ngjarje', city, date: e.date, title: e.title, summary: e.summary, status: e.status, sources: e.sources, people: people(e.people), kind: e.kind })),
  ];
}).sort((a, b) => b.date.localeCompare(a.date));

/** Who governed the city since 2015, oldest first. A merged bashki (Berat+) takes those of its core (Berat). */
export const mandatesOf = (slug: string): Mandate[] =>
  [...(editorialOf(slug).mandates ?? editorialOf(coreOf(slug)).mandates ?? [])].sort((a, b) => a.from.localeCompare(b.from));

/**
 * A party, without its coalition: "Partia Demokratike (Bashkë Fitojmë)" and "Partia Demokratike" are the same party.
 * Used to tie a candidate to the record of earlier mayors and candidates of their party.
 */
const partyAliases: Record<string, string> = { 'lëvizja socialiste për integrim': 'partia e lirisë' };
export const partyKey = (party?: string) => {
  const k = (party ?? '').replace(/\(.*?\)/g, '').trim().toLowerCase();
  return partyAliases[k] ?? k;
};
export const partyName = (party?: string) => (party ?? '').replace(/\s*\(.*?\)/g, '').trim();

/** The party a scandal is counted against: its own `party`, else the party of the first person it is about. */
export const scandalParty = (city: string, s: Scandal): string | undefined => {
  if (s.party) return s.party;
  const people = peopleOf(city);
  return s.people?.map((id) => people.find((c) => c.id === id)?.party).find(Boolean);
};

/**
 * What a candidate inherits from their party, in this city and elsewhere: the mandates the party held here, and the
 * documented cases about its other mayors and candidates. Never the candidate's own cases, which are shown apart.
 */
export function partyRecordOf(city: string, c: Candidate, allCities: string[]) {
  const key = partyKey(c.party);
  if (!key) return undefined;
  const mine = (s: Scandal) => s.people?.includes(c.id);
  const of = (slug: string) => scandalsOf(slug).filter((s) => partyKey(scandalParty(slug, s)) === key);
  const here = of(city).filter((s) => !mine(s));
  const elsewhere = allCities.filter((x) => x !== city).flatMap((x) => of(x).map((s) => ({ city: x, scandal: s })));
  const mandates = mandatesOf(city).filter((m) => partyKey(m.party) === key);
  const people = peopleOf(city);
  const nameOf = (s: Scandal) => (s.people ?? []).map((id) => people.find((p) => p.id === id)?.name).filter(Boolean).join(', ');
  return { party: partyName(c.party), mandates, here: here.map((s) => ({ scandal: s, who: nameOf(s) })), elsewhere };
}

/** Documented cases per party across the given cities, most first. */
export const scandalsByParty = (slugs: string[]) => {
  const counts = new Map<string, { party: string; n: number }>();
  for (const city of slugs) for (const s of scandalsOf(city)) {
    const p = scandalParty(city, s);
    const key = partyKey(p) || '?';
    const entry = counts.get(key) ?? { party: p ? partyName(p) : 'Pa parti të identifikuar', n: 0 };
    entry.n++;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => b.n - a.n);
};
