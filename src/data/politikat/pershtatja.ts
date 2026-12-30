/**
 * The policies of each bashki of the new map, adapted to it, with the reasons: data/generated/adapt/programmes.json, written by
 * `npm run analysis` (the method is at the top of scripts/local_elections/adapt.py). Here the ids get their names, units and sources;
 * nothing is computed or chosen. Beside it, scores.csv has the score of every policy, needs.csv the needs of every bashki and evidence.csv the reports. For /<city>/. A name that no longer exists stops the build.
 */
import programmesJson from '../../../data/generated/adapt/programmes.json';
import scoresCsv from '../../../data/generated/adapt/scores.csv?raw';
import needsCsv from '../../../data/generated/adapt/needs.csv?raw';
import evidenceCsv from '../../../data/generated/adapt/evidence.csv?raw';
import householdsCsv from '../../../data/generated/adapt/households.csv?raw';
import groupSizesCsv from '../../../data/generated/adapt/groups.csv?raw';
import groupHouseholdsCsv from '../../../data/sources/politikat/grupet-familjet.csv?raw';
import groupFiguresCsv from '../../../data/sources/politikat/grupet-treguesit.csv?raw';
import doneCsv from '../../../scripts/local_elections/countries/albania/kryera.csv?raw';
import { costOf } from './catalogue.ts';
import { fmt, newMapCities } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import policiesCsv from '../../../data/politikat.csv?raw';
import { cases, type Case } from '../problemet/dosja.ts';
import { schemes, type Scheme } from './grantet.ts';
import { directions, electedAmong, listTotals, marks, measures, themes, type Direction, socialGroupsById } from './politikat.ts';
import { bashkite, figures, groupsOf, needs as allNeeds, policyRows, profileBadges, type Indicator } from './rregullat.ts';
import { promisedHere, stateLabels, type PastPromise } from './premtimet.ts';
import { studies } from './studimet.ts';
import { groupInText, authors, backs, leaningKeys, leanings, GROUP_RANGE, groupPoints, PART, PER_GROUP, PROMISE, promisePoints, score, socialGroupKeys, socialGroups, standard, type CaseKind, type Leaning, type Outcome, type Part, type Points, type SocialGroup } from '../../scoring.ts';

type Why = 'e-vecante' | 'lloji' | 'dokument' | 'e-perbashket';
interface RawEvidence { kind: string; id: string; how: string; national: boolean; points: number; say: string }
interface RawNeed { name: string; proof: string; worse: number; strong: number; of: number; figures: { indicator: string; value: number; target?: number }[] }
interface RawPolicy {
  id: string; /** The policy of its group (`grupi`) whose place it shares. */ with?: string; why: Why; proof: string; check: string; needs: RawNeed[]; where: { name: string; people: number }[];
  how: { indicator: string; value: number; high: boolean; say: string }[]; evidence: RawEvidence[]; backing: number; calls: string[]; done: string[]; instead: string[];
}
interface Raw { schemes: string[]; core: { id: string; evidence: RawEvidence[]; cases: string[] }[]; policies: RawPolicy[]; left: { name: string; why: string }[] }
const raw = programmesJson as unknown as Record<string, Raw>;

const fail = (what: string): never => { throw new Error(`data/generated/adapt/programmes.json: ${what}. Ekzekuto: npm run analysis`); };
const base = import.meta.env.BASE_URL;
const rowOf = new Map(csvRows(policiesCsv, 'politikat.csv').filter((r) => r.lloji === 'plani27').map((r) => [r.id, r]));
const indicators = new Map(groupsOf(() => true).flatMap((g) => g.rows).map((i) => [i.id, i]));
const listed = new Set(measures.filter((m) => m.policies.length).map((m) => m.recommendation ?? m.id));
const schemeOf = new Map(schemes.map((s) => [s.id, s])), studyOf = new Map(studies.map((s) => [s.id, s])), caseOf = new Map(cases.map((c) => [c.id, c]));

/** The areas of the policies, on the landing map and on /<city>/. None is red, blue or green: those read as the parties (parties.ts). */
export const themeColors: Record<string, string> = {
  mjedisi: '#2a727b', infrastruktura: '#7b55b5', familja: '#c07f4e', ekonomia: '#e2b33c', qeverisja: '#8d96a5', siguria: '#3b2a4d',
  transporti: '#c4aee8', rruget: '#6b4a35', strehimi: '#e3cfa0',
};
/** The area of a policy, as in the matrix: its own, or that of the first figure that shows its need. */
const themeById = new Map(policyRows.map((p) => [p.id, p.theme]));
export const themeOf = (id: string) => { const t = themeById.get(id); return t && themeColors[t] ? t : fail(`politika "${id}" nuk ka temë ose ngjyrë`); };
/** Any list of policies by area, the area with most first, as the card of the landing map has them. */
export const byTheme = <T>(list: T[], id: (x: T) => string) => Object.entries(themes).map(([key, label]) => ({ key, label, color: themeColors[key], items: list.filter((x) => themeOf(id(x)) === key) }))
  .filter((g) => g.items.length).sort((a, b) => b.items.length - a.items.length);

/** A figure with its unit: "19,5% e banimit", "0,46", "po". */
export const show = (i: Indicator, v: number) => {
  if (/^1 po, 0/.test(i.unit)) return v ? 'po' : 'jo';
  if (i.unit === 'viti') return String(v);
  const n = fmt(v, Number.isInteger(v) || Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 10 ? 1 : 2).replace(/,0+$/, '');
  return i.unit.startsWith('%') ? `${n}%` : n;
};
const medians = new Map([...figures].map(([id, by]) => { const v = [...by.values()].map((f) => f.value).sort((a, b) => a - b), m = v.length >> 1; return [id, v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2] as const; }));
/** The figure in the middle of the bashki that have one; none for a yes or no. */
export const median = (i: Indicator) => (/^1 po, 0/.test(i.unit) || i.unit === 'viti' ? '' : show(i, medians.get(i.id)!));

/** The target of a figure: the average of the ten best bashki, or a norm or law. */
export const aim = (i: Indicator) => (/^1 po, 0/.test(i.unit) || i.aim === undefined ? '' : show(i, i.aim));

export interface Evidence { /** Asks for the policy or supports it, and whether it speaks of the whole country. */ how: string; label: string; say: string; href: string; state: string }
export interface FigureLine { name: string; unit: string; source: string; regional: boolean; now: string; target: string; median: string; goal: string; /** A target for the bashki itself (`Synimi 2031`). */ ours: boolean }
export interface Need { name: string; reason: string; proof: string; figures: FigureLine[] }
/** Who proposes the policy elsewhere: the sides of the spectrum in Europe, some of their proposals, and our other bashki. */
export interface Elsewhere {
  verdict: string; total: number; /** Lists per side from left to right, those with no side before the right, as the bars of /politikat/ draw them; sides without a list are left out. */ mix: { label: string; color: string; n: number }[]; sides: { label: string; color: string; lists: number; of: number; share: number }[]; unaligned: number;
  proposals: { city: string; year: string; candidate: string; party: string; text: string; url: string; won?: boolean }[]; cities: { slug: string; name: string }[];
  /** Candidates elected with it, all of Europe. */ elected: number; /** Promised before in this bashki (premtimet.ts). */ here: PastPromise[];
}
export interface Policy {
  id: string; /** The policy whose place in the programme it shares: much like it (`grupi` in politikat.csv). */ with?: string; title: string; body: string; measure: string; cost: string; why: Why; reason: string; proof: string; check: string; href?: string;
  needs: Need[]; /** One per need; the other figures are in its table. */ goals: FigureLine[]; where: { name: string; people: number }[]; how: { name: string; value: string; say: string; high: boolean }[]; evidence: Evidence[]; /** The points of the reports on this bashki. */ backing: number; calls: Scheme[]; done: string[]; elsewhere: Elsewhere; instead: { id: string; title: string; href?: string }[];
}
/** What "Arsyetimi i plotë" shows (PolicyReasoning.astro); a Policy of the programme is one as it is. */
export interface Reasoning { needs: { name: string; figures: FigureLine[] }[]; how?: Policy['how']; /** The conditions that hold it back. */ limits?: FigureLine[]; done?: string[]; instead: Policy['instead']; proof: string; check: string; measure: string }
export interface CorePolicy { id: string; title: string; body: string; evidence: Evidence[]; cases: Case[]; elsewhere: Elsewhere }
export interface Programme { policies: Policy[]; core: CorePolicy[]; left: { why: string; names: string[] }[]; schemes: Scheme[] }

const proofs: Record<string, string> = {
  konfirmuar: 'Nevojën e tregojnë dy burime të pavarura.', 'nje-burim': 'Nevojën e tregon vetëm një burim.', kunder: 'Burimet nuk pajtohen: një e tregon nevojën, një tjetër jo.',
  vend: 'E kërkon ose e mbështet një raport për gjithë vendin; për këtë bashki nuk kemi shifër.',
  dokument: 'E tregon një studim ose një rast i dokumentuar; shifër nuk kemi.', '': 'Nuk kemi shifër as dokument: rrjedh vetëm nga lloji i bashkisë.',
};
const checks: Record<string, string> = { harta: 'Shifra vjen nga OpenStreetMap. Një shërbim që mungon në hartë numërohet si mungesë, prandaj duhet kontrolluar në terren.', banoret: 'Duhen pyetur banorët para se të hyjë në program.', '': '' };
const statusNote: Record<string, string> = { convicted: 'ka dënime', investigation: 'në hetim ose gjyq, pa vendim përfundimtar', audit: 'gjetje auditimi' };

const policy = (id: string) => rowOf.get(id) ?? fail(`politika "${id}" nuk njihet`);
const linkOf = (id: string) => (listed.has(id) ? `${base}politikat/#${id}` : undefined);
/** From left to right. */
const spectrum: [Direction, string][] = [['majtas', 'E majta'], ['gjelber', 'Të gjelbrit'], ['qender', 'Qendra dhe liberalët'], ['djathtas', 'E djathta']];
const noSide = { label: 'Të pavarur dhe të tjerë', color: 'var(--muted)' };
/** What the colours of a bar mean, in the order they are drawn. */
export const barKey = spectrum.map(([d, label]) => ({ label, color: directions[d].color })).toSpliced(3, 0, noSide);
const PROPOSALS = 6;
const europe = new Map<string, Omit<Elsewhere, 'cities' | 'here'>>();
const inEurope = (id: string) => {
  const known = europe.get(id);
  if (known) return known;
  const m = measures.find((x) => x.id === id), all = m?.policies ?? [];
  const own = m ? spectrum.filter(([d]) => marks(m, d)).map(([d]) => directions[d].lists) : [];
  const sides = spectrum.map(([d, label]) => ({ label, color: directions[d].color, lists: m?.lists[d] ?? 0, of: listTotals[d], share: m?.share[d] ?? 0 }));
  // One proposal per city, taking the sides in turn, the newest with a source first.
  const newest = [...all].sort((a, b) => Number(/^https?:/.test(b.url)) - Number(/^https?:/.test(a.url)) || b.year.localeCompare(a.year));
  const picked: typeof all = [];
  for (let more = true; more && picked.length < PROPOSALS;) {
    more = false;
    for (const side of [...spectrum.map(([d]) => d), undefined]) {
      const next = picked.length < PROPOSALS && newest.find((p) => (side ? p.camps.includes(side) : !p.camps.length) && !picked.some((x) => x.city === p.city));
      if (next) { picked.push(next); more = true; }
    }
  }
  const listCount = (rows: typeof all) => new Set(rows.map((p) => `${p.city}|${p.year}|${p.party}`)).size;
  const unaligned = listCount(all.filter((p) => !p.camps.length));
  const mix = [...sides.slice(0, 3).map(({ label, color, lists }) => ({ label, color, n: lists })), { ...noSide, n: unaligned }, { label: sides[3].label, color: sides[3].color, n: sides[3].lists }].filter((x) => x.n);
  const out = {
    mix, total: all.length, sides, unaligned,
    proposals: picked.map(({ city, year, candidate, party, text, url, won }) => ({ city, year, candidate, party, text, url, won })), elected: electedAmong(all),
    verdict: !all.length ? 'Nuk e kemi gjetur te listat evropiane.' : m!.common ? 'E propozojnë të gjitha krahët politikë në Evropë.'
      : own.length ? `Në Evropë e propozojnë më shpesh listat ${own.join(' dhe ')}.` : sides.every((s) => s.lists < 3) ? 'E propozojnë pak lista në Evropë, prandaj krahu nuk dallohet.' : 'Në Evropë e propozojnë disa krahë, asnjë dukshëm më shpesh.',
  };
  europe.set(id, out);
  return out;
};
export const elsewhere = (id: string, slug: string): Elsewhere => ({ ...inEurope(id), here: promisedHere(id, slug), cities: newMapCities.filter((c) => c.slug !== slug && raw[c.slug]?.policies.some((p) => p.id === id)).map(({ slug: s, name }) => ({ slug: s, name })).sort((a, b) => a.name.localeCompare(b.name, 'sq')) });
const evidenceOf = (e: RawEvidence): Evidence => {
  const how = `${(backs as Record<string, string>)[e.how] ?? fail(`"${e.how}" nuk njihet`)}${e.national ? ', për gjithë vendin' : ''}`;
  if (e.kind === 'dosje') { const c = caseOf.get(e.id) ?? fail(`rasti "${e.id}" nuk njihet`); return { how, label: c.title, say: e.say, href: c.sources[0].url, state: statusNote[c.status] ?? '' }; }
  const s = studyOf.get(e.id) ?? fail(`studimi "${e.id}" nuk njihet`);
  return { how, label: `${s.title}${s.year ? ` (${s.year})` : ''}`, say: e.say, href: s.url, state: s.read === 'po' ? '' : 'nuk e kemi lexuar të plotë' };
};
/** The policy states the kinds of bashki it is made for; this one's among them. */
const kindsOf = (id: string, slug: string) => {
  const own = new Set(policyRows.find((p) => p.id === id)?.profile), here = new Set(bashkite.find((b) => b.city.slug === slug)?.profile);
  return profileBadges.filter((b) => own.has(b.key) && here.has(b.key)).map((b) => b.label.toLowerCase());
};
/** The first figure of the need that has a target, beside it; else the figure alone. */
const reasonOf = (n: RawNeed) => {
  const own = n.figures.map((f) => ({ now: f.value, i: indicators.get(f.indicator) ?? fail(`treguesi "${f.indicator}" nuk njihet`) })).filter((x) => !/^1 po, 0/.test(x.i.unit));
  const best = own.find((x) => x.i.aim !== undefined && show(x.i, x.now) !== aim(x.i)) ?? own[0];
  return best ? `${show(best.i, best.now)} këtu${aim(best.i) && `, synimi ${aim(best.i)}`}` : '';
};

const figureLine = (f: { indicator: string; value: number; target?: number }): FigureLine => {
  const i = indicators.get(f.indicator) ?? fail(`treguesi "${f.indicator}" nuk njihet`);
  return { name: i.name, unit: i.unit, source: i.source, regional: i.regional, now: show(i, f.value), median: median(i), goal: i.unit.startsWith('%') ? i.short || i.name : i.name, target: f.target === undefined ? aim(i) : show(i, f.target), ours: f.target !== undefined };
};

/** Undefined for an old bashki that the reform merges: its programme is that of the merged one. */
/** The points of a policy of the programme, with the standard weights. */
const totalOf = (id: string, slug: string) => rawScores[slug]?.find((s) => s.id === id)?.total ?? fail(`te scores.csv mungon "${id}" për ${slug}`);
export function programmeOf(slug: string): Programme | undefined {
  const c = raw[slug];
  if (!c) return undefined;
  const call = (id: string) => schemeOf.get(id) ?? fail(`skema "${id}" nuk njihet`);
  return {
    policies: c.policies.map((p) => {
      const row = policy(p.id), kinds = kindsOf(p.id, slug);
      const needs = p.needs.map((n): Need => ({
        name: n.name, reason: reasonOf(n), proof: proofs[n.proof],
        figures: n.figures.map(figureLine),
      }));
      return {
        id: p.id, with: p.with, title: row.titulli, body: row.pershkrimi, measure: row.matja, cost: costOf(row.kosto), why: p.why, href: linkOf(p.id),
        reason: p.why === 'lloji' && kinds.length ? `Bashkia ka këto veçori: ${kinds.join(', ')}. Politika është bërë për to.` : p.why === 'dokument' ? 'Një dokument për këtë bashki e tregon, edhe pse shifër nuk kemi.' : '',
        proof: proofs[p.proof], check: checks[p.check], needs, goals: needs.flatMap((n) => n.figures.filter((f) => f.ours && f.target && f.target !== f.now).slice(0, 1)),
        where: p.where, how: p.how.map((h) => { const i = indicators.get(h.indicator) ?? fail(`treguesi "${h.indicator}" nuk njihet`); return { name: i.name, value: show(i, h.value), say: h.say, high: h.high }; }),
        evidence: p.evidence.map(evidenceOf), backing: p.backing, calls: p.calls.map(call), done: p.done, elsewhere: elsewhere(p.id, slug), instead: p.instead.map((id) => ({ id, title: policy(id).titulli, href: linkOf(id) })),
      };
    }),
    core: c.core.map((p) => ({ id: p.id, title: policy(p.id).titulli, body: policy(p.id).pershkrimi, elsewhere: elsewhere(p.id, slug), evidence: p.evidence.map(evidenceOf), cases: p.cases.map((id) => caseOf.get(id) ?? fail(`rasti "${id}" nuk njihet`)) }))
      .sort((a, b) => totalOf(b.id, slug) - totalOf(a.id, slug)),
    left: [...new Set(c.left.map((l) => l.why))].map((why) => ({ why, names: c.left.filter((l) => l.why === why).map((l) => l.name) })),
    schemes: c.schemes.map(call),
  };
}

/** STATES in rules.py. */
export type State = 'fort' | 'pjeserisht' | 'jo' | 'pa-shifer' | 'zgjedhje';
interface RawScore {
  /** Its number in the order of the steps, and what it gives of the things the kind of bashki must have (adapt.py). */
  order?: number; serves: string[];
  id: string; place: '' | 'program' | 'berthame'; total: number; parts: Record<Exclude<Part, 'promises' | 'direction' | 'group'>, number | null>; fit: 'po' | 'kudo' | 'tjeter' | 'jo' | 'madhesia' | 'popullsia' | 'kryer'; /** The bashki already does it (kryera.csv). */ done?: { say: string; href: string }; kinds: string[]; choice: boolean;
  /** What rules.py says of the policy here, and whether its conditions hold (HOLDS in scoring.py). */ state: State; holds: boolean; /** Need → its degree here, 0 to 1. */ degrees: Record<string, number | null>;
  /** The strongest an institution measures and the strongest only OpenStreetMap shows (`osm`), whichever exist; `points` before the map's weight. */
  needs: { name: string; proof: string; strength: number; /** Out of ten: 8 at the limit of the need, 10 at twice that (severity() in scoring.py). */ severity: number; /** In how many of the other bashki it is less, whether it is far from the target (STRONG in rules.py), and how many of them have it strong. */ worse: number; special: boolean; strong: number; of: number; osm: boolean; /** It counts half whatever its source (LESS in scoring.py); already in `points`. */ less: boolean; points: number; figures: { indicator: string; value: number }[] }[];
  limits: { indicator: string; value: number }[]; cases: string[]; evidence: RawEvidence[]; here: number; country: number; /** How many institutions, by type and by what their reports do. */ by_type: Record<'here' | 'country', Record<string, number>>;
}
const list = (s: string) => s.split(';').filter(Boolean);
/** A cell of values by name: "smp:x=54.7;smp:y=3". */
const pairs = (s: string) => list(s).map((x): [string, number] => { const at = x.lastIndexOf('='); return [x.slice(0, at), Number(x.slice(at + 1))]; });
const valuesOf = (s: string) => pairs(s).map(([indicator, value]) => ({ indicator, value }));
const needRows = new Map(csvRows(needsCsv, 'needs.csv').map((r) => [`${r.place}|${r.need}`, r]));
const needAt = (place: string, need: string) => needRows.get(`${place}|${need}`) ?? fail(`te needs.csv mungon "${need}" për ${place}`);
const needOf = (place: string, need: string, points: string): RawScore['needs'] => {
  if (!need) return [];
  const n = needAt(place, need);
  return [{ name: n.name, proof: n.proof, strength: Number(n.strength), severity: Number(n.severity), worse: Number(n.worse), special: n.special === 'po', strong: Number(n.strong), of: Number(n.of), osm: n.osm === 'po', less: n.less === 'po', points: Number(points), figures: valuesOf(n.figures) }];
};
/** By policy and place; those on the whole country under the policy alone. */
const reportsOn = new Map<string, RawEvidence[]>();
for (const r of csvRows(evidenceCsv, 'evidence.csv')) {
  const key = `${r.policy}|${r.place}`;
  if (!reportsOn.has(key)) reportsOn.set(key, []);
  reportsOn.get(key)!.push({ kind: 'studim', id: r.study, how: r.how, national: !r.place, points: Number(r.points), say: r.say });
}
const doneBy = new Map(csvRows(doneCsv, 'kryera.csv').map((r) => [`${r.politika}|${r.bashkia}`, { say: r.pse, href: r.burimi }]));
const touched = new Map(csvRows(householdsCsv, 'households.csv').map((r) => [`${r.policy}|${r.place}`, r]));
/** The groups that do not vote in local elections: pupils and the diaspora. */
export const voteless = new Set(csvRows(groupHouseholdsCsv, 'grupet-familjet.csv').filter((r) => r.votues === '0').map((r) => r.grupi));
/** The promises of those elected here with a policy, each once, that we know something of. The verdict comes first; without one, a need still strong during the mandate. */
const outcomesOf = (id: string, slug: string): { promise: PastPromise; outcome: Outcome }[] => [...new Map(promisedHere(id, slug).filter((p) => p.policy.won).map((p) => [p.key, p])).values()].flatMap((promise) => {
  const { state, low } = promise;
  const outcome = state === 'po' || state === 'pjeserisht' || state === 'jo' ? state : low.some((s) => !s.after) ? 'nevoja' as const : undefined;
  return outcome ? [{ promise, outcome }] : [];
});
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}`;
const promisesWhy = (id: string, slug: string, known: number) => {
  if (known) return known === 1 ? 'Një i zgjedhur këtu e kishte premtuar.' : `Mesatarja e ${known} premtimeve të të zgjedhurve këtu.`;
  return promisedHere(id, slug).some((p) => p.policy.won) ? 'Një i zgjedhur këtu e kishte premtuar, por nuk dimë nëse u bë.' : 'Nuk njohim të zgjedhur këtu që ta ketë premtuar.';
};
/** How many policies gain and how many lose by the promises in a bashki, for /cilesimet/. */
export const promiseMoves = (slug: string) => {
  const all = (rawScores[slug] ?? []).map((s) => promisePoints(outcomesOf(s.id, slug).map((o) => o.outcome)) ?? 0);
  return { up: all.filter((n) => n > 0).length, down: all.filter((n) => n < 0).length };
};
/** The residents of 18 or more in a bashki, rounded: those of any policy for everyone. */
export const votersOf = (slug: string) => { const r = [...touched.values()].find((x) => x.place === slug && x.everyone === 'po') ?? fail(`households.csv: mungojnë votuesit për ${slug}`); return Number(r.voters); };
/** How many voters the groups that a policy reaches have in a bashki, and which groups. */
const votesWhy = (id: string, slug: string) => {
  const r = touched.get(`${id}|${slug}`);
  if (!r) return 'Nuk e kemi vlerësuar ende cilëve grupeve u shërben.';
  if (r.everyone === 'po') return `Është për të gjithë njësoj, prandaj u flet të gjitha votave dhe merr ${PART} pikë në çdo bashki.`;
  // whom it reaches: groups, or the households of a figure; women are in almost every household, so they narrow nothing
  const say = (g: string) => (g in socialGroups ? groupInText(g as SocialGroup) : g === 'pa-shifer' ? 'grupi që i shërben' : (indicators.get(g)?.name ?? fail(`households.csv: "${g}" nuk njihet`)).toLowerCase());
  const counted = list(r.groups).filter((g) => g !== 'gra' && !list(r.unknown).includes(g)), names = counted.map(say).join(', ');
  const unknown = list(r.unknown).map(say).join(', ');
  if (r.votes_share === '') return `Askush nuk e numëron sipas bashkisë: ${unknown}.`;
  if (counted.length && counted.every((g) => voteless.has(g))) return `Nuk voton në zgjedhjet vendore, prandaj nuk merr pikë këtu: ${names}.`;
  return `Grupet që prek kanë afërsisht ${fmt(Number(r.voters))} votues 18 vjeç e lart, ${fmt(Number(r.votes_share), 1).replace(/,0$/, '')}% të bashkisë: ${names}.${unknown && ` Pa shifër: ${unknown}.`} Tregon sa votuesve u flet politika, jo sa vota fiton.`;
};
const rawScores: Record<string, RawScore[]> = {};
for (const r of csvRows(scoresCsv, 'scores.csv')) (rawScores[r.place] ??= []).push({
  id: r.policy, place: r.slot as RawScore['place'], total: Number(r.total), fit: r.fit as RawScore['fit'], kinds: list(r.kinds), choice: r.choice === 'po', state: r.state as State, holds: r.holds === 'po',
  parts: { profile: Number(r.profile), indicators: r.indicators === '' ? null : Number(r.indicators), problems: Number(r.problems), reports: Number(r.reports), votes: r.votes === '' ? null : Number(r.votes) },
  done: r.fit === 'kryer' ? doneBy.get(`${r.policy}|${r.place}`) ?? fail(`te kryera.csv mungon "${r.policy}" për ${r.place}`) : undefined,
  degrees: Object.fromEntries(list(r.needs).map((n) => { const { degree } = needAt(r.place, n); return [n, degree === '' ? null : Number(degree)]; })),
  needs: [...needOf(r.place, r.measured_need, r.measured_points), ...needOf(r.place, r.mapped_need, r.mapped_points)],
  order: r.order === '' ? undefined : Number(r.order), serves: list(r.serves), limits: valuesOf(r.limits), cases: list(r.cases), evidence: [...reportsOn.get(`${r.policy}|${r.place}`) ?? [], ...reportsOn.get(`${r.policy}|`) ?? []],
  here: Number(r.here), country: Number(r.country), by_type: { here: Object.fromEntries(pairs(r.here_by)), country: Object.fromEntries(pairs(r.country_by)) },
});
export const scoreParts: { key: Part; label: string; about: string }[] = [
  { key: 'profile', label: 'Profili', about: '10 kur politika është bërë për këtë lloj bashkie, 5 kur vlen kudo, 0 kur është për bashki të tjera.' },
  { key: 'indicators', label: 'Treguesit', about: 'Sa larg synimit është shifra e bashkisë, nga 0 në 10. Synimi është mesatarja e dhjetë bashkive më të mira, ose norma. 0 kur synimi është arritur, 8 kur arrin kufirin ku nevoja është e plotë, 10 kur shkon dy herë më larg. Nevojat që i tregon vetëm OpenStreetMap vlejnë gjysmën e atyre që i matin institucionet, ose më pak, po ta ulësh te Cilësimet. Gjysmën vlejnë edhe mbështetja për aftësinë e kufizuar, nevojat nga harta e klimës dhe interneti fiks, sepse shifra e tregon vetëm pjesërisht se ku duhet politika. Ulet kur kushtet e politikës nuk plotësohen. Vizë kur nuk kemi shifër.' },
  { key: 'problems', label: 'Problematikat', about: '5 për çdo rast të dokumentuar këtu që lidhet me politikën, deri në 10.' },
  { key: 'reports', label: 'Raportet', about: 'Pikët e raporteve që e kërkojnë ose e mbështesin, deri në 10. Raportet për gjithë vendin vlejnë gjysmën.' },
];
/** Counts only once the visitor gives it a weight (/cilesimet/). */
export const votesPart = { key: 'votes' as const, label: 'Votat', about: `Vetëm kur i jep peshë te Cilësimet: sa pjesë të votave të bashkisë kanë grupet që prek politika: 1 pikë për çdo 10%. Një politikë për të gjithë i ka të gjitha, prandaj merr ${PART}. Numërojmë banorët 18 vjeç e lart të grupit dhe supozojmë se çdo grup voton njësoj, sepse pjesëmarrja sipas grupit nuk botohet. Te familjet me fëmijë numërojmë prindërit; kur politika është për çerdhe ose kopsht, vetëm ata të fëmijëve të asaj moshe. Nxënësit dhe diaspora nuk votojnë, prandaj kanë 0. Vizë kur askush nuk i numëron grupet e saj. Janë vlerësime dhe nuk tregojnë kë do të votonin.` };
/** Counts only once the visitor gives it a weight (/cilesimet/). */
export const promisesPart = { key: 'promises' as const, label: 'Premtimet', about: `Vetëm kur i jep peshë te Cilësimet: çfarë u bë me politikën kur dikush u zgjodh këtu duke e premtuar. +${PROMISE.jo} kur premtimi nuk u mbajt, +${PROMISE.nevoja} kur askush nuk e ka kontrolluar, por nevoja mbeti e fortë gjatë mandatit, ${PROMISE.pjeserisht} kur u mbajt pjesërisht dhe −${-PROMISE.po} kur u mbajt. Nga disa premtime merret mesatarja. Vizë kur nuk dimë gjë. Verdiktet janë të Faktoje, që kontrollon vetëm disa premtime.` };
/** Counts only once the visitor turns some directions down (/cilesimet/). */
export const directionPart = { key: 'direction' as const, label: 'Drejtimi', about: 'Vetëm kur te Cilësimet drejtimet nuk peshojnë njësoj: sa lista partish të atij drejtimi e propozojnë në Evropë. 10 kanë dhjetë politikat që ato i propozojnë më shpesh, të tjerat në përpjesëtim. Nga disa drejtime vlen ai që i jep më shumë pikë. Pjesa peshon sa ndryshimi mes drejtimit më të lartë dhe më të ulët.' };
/** Counts only once the visitor puts a social group first (/cilesimet/). */
export const groupPart = { key: 'group' as const, label: 'Grupi', about: `Vetëm kur te Cilësimet zgjedh grupe që duan përparësi: rreth ${fmt(PER_GROUP, 1)} pikë për çdo grup të zgjedhur të cilit politika i jep përparësi, deri në ${PART}. Pikët rriten ose ulen sipas madhësisë së grupit këtu, krahasuar me mesin e bashkive: nga ${fmt(groupPoints(0, 1), 1)} në ${fmt(groupPoints(GROUP_RANGE[1], 1), 1)}. Kur nuk kemi shifër për grupin, mbeten ${fmt(PER_GROUP, 1)}. Përparësitë i ka vlerësuar Plani27, pa kontroll nga ekspertët.` };
/** Social group → the figure that says how large it is in a bashki (grupet-treguesit.csv); a group with none is worth the same everywhere. */
export const groupFigures = new Map(csvRows(groupFiguresCsv, 'grupet-treguesit.csv').map((r) => {
  const wrong = (what: string): never => { throw new Error(`grupet-treguesit.csv, rreshti ${r._line}: ${what}`); };
  if (!(socialGroupKeys as string[]).includes(r.grupi)) wrong(`grupi "${r.grupi}" nuk njihet`);
  if (!['vlera', 'pjesa-tjeter'].includes(r.ana)) wrong(`ana "${r.ana}" duhet vlera ose pjesa-tjeter`);
  const indicator = indicators.get(r.treguesi) ?? wrong(`treguesi "${r.treguesi}" nuk njihet`);
  if (r.ana === 'pjesa-tjeter' && !indicator.unit.startsWith('%')) wrong(`"${r.treguesi}" nuk është përqindje`);
  // the rest of a share: outside the city, where the figure is inside it. The median turns with it.
  const side = (v: number) => (r.ana === 'pjesa-tjeter' ? 100 - v : v);
  return [r.grupi as SocialGroup, { name: r.emri, note: r.pse, indicator, median: side(medians.get(r.treguesi)!), at: (slug: string) => { const f = figures.get(r.treguesi)!.get(slug); return f && side(f.value); } }] as const;
}));
if (groupFigures.size !== csvRows(groupFiguresCsv, 'grupet-treguesit.csv').length) throw new Error('grupet-treguesit.csv: një grup përsëritet');
/** What each social group is worth in a bashki once the visitor puts it first, and from what. */
const groupsIn = (slug: string) => new Map(socialGroupKeys.map((key) => {
  const f = groupFigures.get(key), here = f?.at(slug), points = groupPoints(here, f?.median), worth = `${fmt(points, 1).replace(/,0$/, '')} pikë`;
  return [key, { key, points, say: `${socialGroups[key]}: ${worth}. ${f && here !== undefined ? `${f.name}: ${show(f.indicator, here)} këtu, ${show(f.indicator, f.median)} mesi i bashkive${f.indicator.regional ? ' (shifër e qarkut)' : ''}.` : 'Nuk kemi shifër për madhësinë e grupit këtu.'}` }] as const;
}));
/** The social groups a policy puts first, with how large each is in a bashki where there is a figure; empty for everyone alike, undefined when not judged. */
export const groupsHere = (id: string, slug: string) => socialGroupsById.get(id)?.map((key) => {
  const f = groupFigures.get(key), here = f?.at(slug);
  return { key, label: socialGroups[key], figure: f && here !== undefined ? `${f.name}: ${show(f.indicator, here)} këtu, ${show(f.indicator, f.median)} mesi i bashkive${f.indicator.regional ? ' (shifër e qarkut)' : ''}` : '' };
});
const whoCounts = new Map(csvRows(groupHouseholdsCsv, 'grupet-familjet.csv').map((r) => [r.grupi, r.kush]));
const groupSizes = Map.groupBy(csvRows(groupSizesCsv, 'groups.csv'), (r) => r.place);
/** How many people each social group has in a bashki and how many households have someone of it (households.py); `people` is undefined for a group nobody counts. Empty for an old bashki that merges. */
export const groupSizesOf = (slug: string) => (groupSizes.get(slug) ?? []).map((r) => {
  const key = r.group as SocialGroup;
  if (!socialGroups[key]) throw new Error(`groups.csv: grupi "${r.group}" nuk njihet`);
  return { key, label: socialGroups[key], who: whoCounts.get(key) ?? '', regional: r.level === 'qark', imputed: r.imputed === 'po', people: r.people === '' ? undefined : Number(r.people), households: r.households === '' ? undefined : Number(r.households), voters: r.voters === '' ? undefined : Number(r.voters), /** Whom its voters are counted from: wider than `people` for the workers. */ votePeople: r.vote_people === '' ? undefined : Number(r.vote_people), peopleShare: Number(r.people_share), householdsShare: Number(r.households_share) };
});
/** The most points of a policy. */
export const most = PART * scoreParts.length;
/** The social groups it puts first, for the filter of the landing map; `te-gjithe` when it is for everyone alike. */
export const groupsOn = (id: string): string[] => { const own = socialGroupsById.get(id); return own?.length === 0 ? ['te-gjithe'] : own ?? []; };
/** What it changes (`ndikimi`), for the filters of the landing page. */
export const effectsOf = (id: string) => list(policy(id).ndikimi);
/** A policy in a few words, for the landing map. */
export const policyCard = (id: string) => { const row = policy(id); return { title: row.titulli, body: row.pershkrimi, theme: themeOf(id), cost: costOf(row.kosto), groups: groupsOn(id), effects: effectsOf(id) }; };
export interface Figure { name: string; now: string; median: string; aim: string }
export interface Score {
  id: string; title: string; href?: string; place: RawScore['place']; theme: { label: string; color: string }; total: number; /** To count again with other weights. */ points: Points;
  parts: { key: Part; label: string; points: number | null; why: string; links: { say: string; label: string; href: string; state: string }[] }[];
  /** What the indicators rest on: one of the two counts, by the weight of the map. */
  /** False when it is only for another kind or size of bashki. */
  fits: boolean;
  /** Fewer people than the policy needs (`popullsia_min`). */
  small: boolean;
  /** The bashki already does it: never suggested there. */
  done?: { say: string; href: string };
  needs: { name: string; from: 'measured' | 'mapped'; shown: boolean; why: string; /** From 0 to PART; `severity` also counts how far past the limit. */ strength: number; severity: number; worse: number; special: boolean; strong: number; of: number; /** The sources disagree. */ disputed: boolean; figures: Figure[] }[];
  /** The social groups it puts first: what each adds here once chosen, and from which figure. */
  groups: { key: SocialGroup; say: string }[];
  /** For /politikat/test/: the state by the rules, whether the conditions hold and the figures that hold it back, and the points of the reports on this bashki. */
  state: State; holds: boolean; limits: Figure[]; here: number;
}
/**
 * How many party lists of a direction propose the policy in Europe, as points. PART for the TOP policies they propose most, the others in
 * proportion to the last of these: the sides have very different numbers of lists, and one policy far ahead would flatten the rest.
 */
const TOP = 10;
const listsFor = new Map(measures.map((m) => [m.id, { ...m.lists, tjeter: inEurope(m.id).unaligned } as Record<Leaning, number>]));
const fullAt = Object.fromEntries(leaningKeys.map((k) => [k, [...listsFor.values()].map((l) => l[k]).sort((a, b) => b - a)[TOP - 1]])) as Record<Leaning, number>;
const sidesOf = (id: string): Points['sides'] => Object.fromEntries(leaningKeys.map((k) => [k, Math.min(PART, Math.round((PART * (listsFor.get(id)?.[k] ?? 0)) / fullAt[k]))]));
const authorsOf = (s: RawScore): Points['reports'] => {
  const out: Points['reports'] = {};
  for (const [n, by] of [s.by_type.here, s.by_type.country].entries()) for (const [key, count] of Object.entries(by)) {
    if (!Object.hasOwn(authors, key.split(':')[0])) fail(`lloji "${key}" i burimet.csv nuk njihet`);
    (out[key] ??= [0, 0])[n] += count;
  }
  return out;
};
const count = (by: Record<string, number>) => Object.values(by).reduce((a, b) => a + b, 0);
const casesOf = (ids: string[]): Points['cases'] => {
  const out: Points['cases'] = {};
  for (const id of ids) { const k = (caseOf.get(id) ?? fail(`rasti "${id}" nuk njihet`)).status as CaseKind; out[k] = (out[k] ?? 0) + 1; }
  return out;
};
/** The problem a policy answers first, as `lead` in adapt.py: the one with most points, or without a figure the first it is for. */
const problemOf = (s: RawScore) => (s.needs.length ? s.needs.reduce((a, b) => (b.points * (b.osm ? 0.5 : 1) > a.points * (a.osm ? 0.5 : 1) ? b : a)).name : allNeeds.find((n) => n.policies.some((p) => p.id === s.id))?.name);
/** Every policy with its score here, with the standard weights, and what each part rests on, the highest first. */
export function scoresOf(slug: string): Score[] {
  const line = (f: { indicator: string; value: number }): Figure => { const i = indicators.get(f.indicator) ?? fail(`treguesi "${f.indicator}" nuk njihet`); return { name: i.name, now: show(i, f.value), median: median(i), aim: aim(i) }; };
  const inCity = groupsIn(slug);
  return (rawScores[slug] ?? []).map((s) => {
    const kinds = s.kinds.flatMap((k) => profileBadges.find((b) => b.key === (k === 'rural' ? 'rurale' : k))?.label.toLowerCase() ?? []).join(', ');
    const own = (socialGroupsById.get(s.id) ?? []).map((g) => inCity.get(g)!);
    const kept = outcomesOf(s.id, slug);
    const sides = sidesOf(s.id), points: Points = {
      profile: s.parts.profile!, general: s.fit === 'kudo', cases: casesOf(s.cases), reports: authorsOf(s), sides, votes: s.parts.votes, promises: promisePoints(kept.map((o) => o.outcome)), groups: Object.fromEntries(own.map((g) => [g.key, g.points])),
      services: [policy(s.id).kompetenca, ...policy(s.id).kompetenca_tjera.split(';')].map((x) => x.trim()).filter(Boolean),
      needs: { measured: s.needs.find((n) => !n.osm)?.name, mapped: s.needs.find((n) => n.osm)?.name }, problem: problemOf(s), excludes: policy(s.id).perjashton || undefined, group: policy(s.id).grupi || undefined, order: s.order, serves: s.serves,
      measured: s.needs.find((n) => !n.osm)?.points, mapped: s.needs.find((n) => n.osm)?.points,
    };
    const now = score(points, standard);
    if (now.total !== s.total || scoreParts.some(({ key }) => now.parts[key] !== s.parts[key as keyof RawScore['parts']])) fail(`pikët e "${s.id}" për ${slug} nuk dalin njësoj te src/scoring.ts dhe scoring.py`);
    const limits = s.limits.length ? ` Kushtet që e ulin: ${s.limits.map(line).map((l) => `${l.name} (${l.now})`).join(', ')}.` : '';
    const why: Record<Part, string> = {
      profile: { po: `Është bërë për këtë lloj bashkie: ${kinds}.`, kudo: 'Vlen për çdo lloj bashkie.', tjeter: `Është menduar më shumë për bashki të tjera: ${kinds}.`, jo: `Është vetëm për bashki të tjera: ${kinds}.`, madhesia: 'Nuk është për bashki të kësaj madhësie.', popullsia: 'Ka kuptim vetëm në bashki me më shumë banorë.', kryer: `Bashkia e ka kryer tashmë. ${s.done?.say ?? ''}.` }[s.fit],
      indicators: s.choice ? 'Është zgjedhje politike: asnjë shifër nuk e vendos.' : s.needs.length ? '' : 'Nuk kemi shifër që e tregon nevojën.',
      problems: s.cases.length ? `${s.cases.length === 1 ? 'Një rast i dokumentuar' : `${s.cases.length} raste të dokumentuara`} në këtë bashki.` : 'Asnjë rast i dokumentuar këtu nuk lidhet me të.',
      reports: s.here || s.country ? `Institucione që e kërkojnë ose e mbështesin: ${count(s.by_type.here)} për këtë bashki, ${count(s.by_type.country)} për gjithë vendin.` : 'Asnjë raport nuk e përmend.',
      votes: votesWhy(s.id, slug), promises: promisesWhy(s.id, slug, kept.length),
      direction: listsFor.has(s.id) ? `Sa lista e propozojnë në Evropë: ${leaningKeys.map((k) => `${leanings[k].toLowerCase()} ${listsFor.get(s.id)![k]} (${sides[k]} pikë)`).join(', ')}.` : 'Nuk e kemi gjetur te listat evropiane.',
      group: own.length ? '' : 'Vlen njësoj për të gjithë banorët.',
    };
    return {
      id: s.id, title: policy(s.id).titulli, href: linkOf(s.id), place: s.place, theme: { label: themes[themeOf(s.id)], color: themeColors[themeOf(s.id)] }, total: s.total, points, fits: !['jo', 'madhesia', 'popullsia', 'kryer'].includes(s.fit), done: s.done, small: s.fit === 'popullsia',
      state: s.state, holds: s.holds, degrees: s.degrees, limits: s.limits.map(line), here: s.here, groups: own.map(({ key, say }) => ({ key, say })),
      needs: s.choice ? [] : s.needs.map((n) => {
        const from = n.osm ? 'mapped' as const : 'measured' as const;
        return { name: n.name, from, shown: now.from === from, strength: n.strength, severity: n.severity, less: n.less, worse: n.worse, special: n.special, strong: n.strong, of: n.of, disputed: n.proof === 'kunder', figures: n.figures.map(line), why: `${n.name}: nevoja është ${fmt(n.severity, 1).replace(/,0$/, '')} nga 10.${n.severity > 8 ? ' Shifra e kalon kufirin ku nevoja është e plotë.' : ''} ${proofs[n.proof]}${n.osm ? ' Shifra vjen nga OpenStreetMap, prandaj peshon ndryshe.' : ''}${n.less ? ' Vlen gjysmën: ka vetëm një burim dhe shumica e bashkive me shifër janë në fund të shkallës.' : ''}${limits}` };
      }),
      parts: [...scoreParts, votesPart, promisesPart, directionPart, groupPart].map(({ key, label }) => ({
        key, label, points: now.parts[key], why: why[key],
        links: key === 'problems' ? s.cases.map((id) => { const c = caseOf.get(id) ?? fail(`rasti "${id}" nuk njihet`); return { say: '', label: c.title, href: c.sources[0].url, state: statusNote[c.status] ?? '' }; })
          : key === 'promises' ? kept.map(({ promise: p, outcome }) => ({ say: `${signed(PROMISE[outcome])}: ${[p.policy.candidate || p.party, p.policy.year].join(', ')}`, label: p.albanian ? `“${p.text}”` : 'premtimi', href: p.policy.url, state: outcome === 'nevoja' ? 'pa kontroll, por nevoja mbeti e fortë' : `${stateLabels[outcome].toLowerCase()} sipas ${p.policy.keptBy}` }))
          : key === 'reports' ? s.evidence.map(evidenceOf).map((e) => ({ say: `${e.how}: ${e.say}`, label: e.label, href: e.href, state: e.state })) : [],
      })),
    };
  });
}
/** The full reasoning of the policies outside the programme's own places (the core and the others), by id, from their scores. */
export function reasoningOf(slug: string, programme?: Programme): Map<string, Reasoning> {
  return new Map((rawScores[slug] ?? []).filter((s) => s.place !== 'program').map((s) => {
    const needs = s.choice ? [] : s.needs, names = new Set(needs.map((n) => n.name)), shown = needs.filter((n) => n.strength > 0);
    const proof = s.choice ? 'Është zgjedhje politike: asnjë shifër nuk e vendos.'
      : shown.length ? proofs[shown[0].proof]
      : needs.length ? 'Shifrat që kemi nuk tregojnë nevojë këtu.'
      : s.here || s.cases.length ? proofs.dokument : s.country ? proofs.vend
      : 'Nuk kemi shifër as dokument për këtë bashki.';
    const check = shown.length ? (shown.every((n) => n.osm) ? checks.harta : '') : s.here || s.cases.length || needs.length ? '' : checks.banoret;
    return [s.id, {
      needs: needs.map((n) => ({ name: n.name, figures: n.figures.map(figureLine) })), limits: s.limits.map(figureLine), proof, check, measure: policy(s.id).matja,
      instead: (programme?.policies ?? []).filter((p) => p.needs.some((n) => names.has(n.name))).map(({ id, title, href }) => ({ id, title, href })),
    }];
  }));
}
/** Why a policy outside the programme suits this bashki, by the same reasons as those in it; undefined when nothing shows it. For the visitor's own weights. */
export const whyHere = (s: Score): Why | undefined => {
  const need = s.needs.find((n) => n.shown && n.strength > 0);
  return need?.special ? 'e-vecante' : s.here ? 'dokument' : !s.points.general && s.points.profile === PART ? 'lloji' : need && s.state === 'fort' ? 'e-perbashket' : undefined;
};
/** Where each policy is in the programme, the core included: the bashki of the new map, those where it has most points first. */
export const suggestedIn = new Map<string, { slug: string; name: string; total: number }[]>();
for (const c of newMapCities) for (const s of rawScores[c.slug] ?? []) if (s.place) suggestedIn.set(s.id, [...(suggestedIn.get(s.id) ?? []), { slug: c.slug, name: c.name, total: s.total }]);
for (const list of suggestedIn.values()) list.sort((x, y) => y.total - x.total || x.name.localeCompare(y.name, 'sq'));

for (const c of newMapCities) if (!rawScores[c.slug]) fail(`te scores.csv mungon bashkia "${c.slug}"`);
for (const c of newMapCities) if (!raw[c.slug]) fail(`mungon bashkia "${c.slug}"`);

/** Every indicator with a figure here, by group, beside the median, for the tab Treguesit; `strong`: from here a need is strong (STRONG in rules.py). */
export const indicatorsOf = (slug: string) => groupsOf(() => true).map((g) => ({
  key: g.key, label: g.label,
  rows: g.rows.flatMap((i) => { const f = figures.get(i.id)!.get(slug); return f ? [{ id: i.id, name: i.name, unit: i.unit, source: i.source, regional: i.regional, value: show(i, f.value), median: median(i), strong: (f.degree ?? 0) >= 0.67 }] : []; }),
})).filter((g) => g.rows.length);
