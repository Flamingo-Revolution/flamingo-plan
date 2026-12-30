/**
 * The list of /politikat/: its rows, in order, and all that a row, its popup and the filters say (PolicyList.astro). Computed once for the page and for the file of every popup.
 */
import { camps, rowOf } from './evropa.ts';
import { newMapCities } from '../bashkite/cities.ts';
import { costLabels, flamingoKeys } from './catalogue.ts';
import { flamingoPrinciples, frameworks, recommendations, type FlamingoKey, type FrameworkKey } from './catalogue.ts';
import { suggestedIn } from './pershtatja.ts';
import { directionKeys, directions, electedAmong, knownAmong, listTotals, marks, marksUnaligned, unalignedShare, measures, otherPolicies, policies, profileKeys, profiles, profilesById, profilesOf, sizeKeys, sizeOf, sizes, sizesById, ruralFirst, socialGroupsById, themes, type Direction, type Measure, type Policy } from './politikat.ts';
import { socialGroupKeys, socialGroups } from '../../scoring.ts';
import { type PublicService } from './kompetencat.ts';
import { groupKeys, groups, type GroupKey } from './groups.ts';
import { addedPrinciples, demandedPolicies } from '../faqet/methodology.ts';

export interface Row {
  key: string; title: string; body: string; group: GroupKey; theme: string;
  frameworks: FrameworkKey[]; flamingo: FlamingoKey[];
  /** Bashki that have it in their programme; undefined when it is not a policy of ours. */
  cities?: number;
  europe: Measure;
  draft?: boolean;
  /** Not a policy of ours: one proposed only in Europe, or the promises that name no measure. */
  other?: 'politike' | 'pergjithshme';
}

/** Its address on the page (#<id>) and the name of the file with what its popup shows. */
export const rowId = (r: Row) => r.key.replace(':', '-');
/** In how many programmes it is, of the bashki of the new map. */
export const programmesWith = (id: string) => suggestedIn.get(id)?.length ?? 0;
export const sameAs = new Map(measures.filter((m) => m.recommendation).map((m) => [m.recommendation, m]));
export const proposals = (r: Row) => r.europe.policies;
export const rows: Row[] = [
  ...recommendations.filter((r) => sameAs.has(r.id)).map((r): Row => ({
    key: r.id, title: r.title, body: r.body, group: r.group, theme: sameAs.get(r.id)!.theme,
    frameworks: r.frameworks, flamingo: r.flamingo, cities: programmesWith(r.id), europe: sameAs.get(r.id)!, draft: r.draft,
  })),
  ...measures.filter((m) => !m.recommendation).map((m): Row => ({ key: m.id, title: m.title, body: m.body, group: m.group, theme: m.theme, frameworks: m.frameworks, flamingo: m.flamingo, cities: programmesWith(m.id), europe: m, draft: true })),
/** Ours without a proposal behind it are listed only when they say where something similar is done (`burimi`). */
].filter((r) => proposals(r).length || r.europe.examples.length).sort((x, y) => proposals(y).length - proposals(x).length || (y.cities ?? -1) - (x.cities ?? -1) || x.title.localeCompare(y.title, 'sq'));
for (const r of rows) if (!(r.theme in themes)) throw new Error(`politikat: "${r.key}" nuk ka temë`);

export const answered = new Set(rows.flatMap(proposals));
export const listKey = (p: Policy) => `${p.city}|${p.year}|${p.party}`;
export const listCount = (ps: Policy[]) => new Set(ps.map(listKey)).size;
export const otherRow = (key: string, title: string, theme: string, own: Policy[], service?: PublicService): Row => {
  const lists = Object.fromEntries(directionKeys.map((d) => [d, listCount(own.filter((p) => p.camps.includes(d)))])) as Record<Direction, number>;
  return { key, title, body: '', group: 'F1', theme, frameworks: [], flamingo: [], other: service ? 'politike' : 'pergjithshme', europe: { policies: own, lists, service } as unknown as Measure };
};
export const placed = new Set([...answered, ...otherPolicies.flatMap((o) => o.policies)]);
/** Aims without a measure ("improve healthcare"): no policy to name, so one row, always last. */
export const vague = policies.filter((p) => !placed.has(p));
export const others: Row[] = [
  ...otherPolicies.map((o) => otherRow(o.id, o.title, o.theme, o.policies, o.service)).sort((x, y) => proposals(y).length - proposals(x).length || x.title.localeCompare(y.title, 'sq')),
  ...(vague.length ? [otherRow('pa-mase-konkrete', 'Premtime ende pa politikë', '', vague)] : []),
];
for (const id of Object.keys(demandedPolicies)) if (!rows.some((r) => r.key === id)) throw new Error(`politikat: "${id}" te demandedPolicies nuk është në listë`);
/** Most proposed first, whether the policy is ours or not; the promises that name no measure stay last. */
export const vagueLast = (r: Row) => Number(r.other === 'pergjithshme');
export const entries = [...rows, ...others].sort((x, y) => vagueLast(x) - vagueLast(y) || proposals(y).length - proposals(x).length || listCount(proposals(y)) - listCount(proposals(x)) || x.title.localeCompare(y.title, 'sq'));
if (new Set(entries.flatMap(proposals)).size !== policies.length) throw new Error('politikat: disa propozime nuk janë në listë');

/** Where a policy applies, empty when it is every bashki, so the row says only what sets a policy apart; the promises that name no measure have none. */
export const sizesOf = (r: Row) => sizesById.get(r.key) ?? [];
export const whereOf = (r: Row) => {
  const own = sizesOf(r);
  return own.length === sizeKeys.length ? '' : own.length === 1 ? `Vetëm ${sizes[own[0]].label.toLowerCase()}` : own.map((k, i) => (i ? sizes[k].short : sizes[k].label)).join(', ').replace(/, ([^,]*)$/, ' dhe $1');
};
export const profilesFor = (r: Row) => profilesById.get(r.key) ?? [];
/** The social groups it puts first (grupet.csv): none for everyone alike, undefined when not judged. */
export const groupsFor = (r: Row) => socialGroupsById.get(r.key);
/** The kinds of city it matters most to, and the mostly rural bashki when it is about villages or farms. */
export const mostFor = (r: Row) => [...profilesFor(r).map((k) => `qytete ${profiles[k].short}`), ...(ruralFirst.has(r.key) ? ['bashki rurale'] : [])].join(', ');
export const byProfile = Object.fromEntries(profileKeys.map((k) => [k, newMapCities.filter((c) => profilesOf(c.plus ?? [c.slug]).includes(k))]));
export const noteOf = (r: Row) => {
  const most = mostFor(r);
  return [whereOf(r), most && `${whereOf(r) ? 'sidomos' : 'Sidomos'} ${most}`].filter(Boolean).join(' · ');
};
/** The bashki of the new map in each size (Degree of Urbanisation). */
export const bySize = Object.fromEntries(sizeKeys.map((k) => [k, newMapCities.filter((c) => sizeOf(c.plus ?? [c.slug]) === k)]));

/** The cities that proposed it, those with most proposals first. */
export const citiesOf = (r: Row) => {
  const n = new Map<string, number>();
  for (const p of proposals(r)) n.set(p.city, (n.get(p.city) ?? 0) + 1);
  return [...n].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([c]) => c);
};
export const backed = (r: Row) => {
  const all = citiesOf(r), rest = all.length - 3;
  return rest > 0 ? `${all.slice(0, 3).join(', ')} dhe ${rest} ${rest === 1 ? 'vend tjetër' : 'vende të tjera'}` : all.join(', ').replace(/, ([^,]*)$/, ' dhe $1');
};
export const won = (r: Row) => electedAmong(proposals(r));
/** Of the candidates whose result we know: a list for a council has none. */
export const known = (r: Row) => knownAmong(proposals(r));
export const before = (r: Row) => r.other !== 'pergjithshme' && proposals(r).some((p) => p.country === 'Albania');
export const counted = (n: number) => `${n} ${n === 1 ? 'propozim' : 'propozime'}`;
/** Each European proposal by number, so that the list can count those of several policies once. */
export const position = new Map(policies.map((p, i) => [p, i]));
export const ownOf = (r: Row): Side[] => (r.other ? [] : [...directionKeys.filter((k) => marks(r.europe, k)), ...(marksUnaligned(r.europe) ? ['tjeter' as const] : [])]);
export const textOf = (r: Row) => [r.title, r.body, themes[r.theme] ?? '', ...r.flamingo.map((f) => flamingoPrinciples[f].label), ...new Set(proposals(r).flatMap((p) => [p.city, p.country, p.party]))].join(' ').toLowerCase();

/** A principle that answers a demand of the protest; the others Plani27 added, and the page says so. */
export const demanded = (f: FlamingoKey) => !addedPrinciples.includes(f);
/** The demanded ones first. */
export const principlesOf = (r: Row) => [...r.flamingo].sort((x, y) => Number(demanded(y)) - Number(demanded(x)));
/** The sides from left to right, as the bars draw them, the right always at the right end; `tjeter`: independents and parties without a clear side, in the middle. */
export type Side = Direction | 'tjeter';
export const sides: Record<Side, { label: string; short: string; color: string }> = {
  majtas: { label: 'E majta', short: 'e majtë', color: directions.majtas.color },
  gjelber: { label: 'Të gjelbrit', short: 'e gjelbër', color: directions.gjelber.color },
  qender: { label: 'Qendra dhe liberalët', short: 'qendër dhe liberalë', color: directions.qender.color },
  tjeter: { label: 'Të pavarur dhe të tjerë', short: 'të tjerë', color: 'var(--muted)' },
  djathtas: { label: 'E djathta', short: 'e djathtë', color: directions.djathtas.color },
};
export const sideKeys = Object.keys(sides) as Side[];
export const sideDirections = sideKeys.filter((k): k is Direction => k !== 'tjeter');
/** The party lists behind a policy, by side. A left-green list counts on both sides, as in `lists` of a measure. */
export const compositionOf = (r: Row) => sideKeys.map((side) => {
  const own = proposals(r).filter((p) => (side === 'tjeter' ? !p.camps.length : p.camps.includes(side)));
  const parties = new Map<string, Policy[]>();
  for (const p of own) parties.set(`${p.party} (${p.country})`, [...(parties.get(`${p.party} (${p.country})`) ?? []), p]);
  return { side, ...sides[side], n: listCount(own), parties: [...parties].map(([name, ps]) => ({ name, n: listCount(ps) })).sort((x, y) => y.n - x.n || x.name.localeCompare(y.name)) };
}).filter((c) => c.n);
export const shareOf = (r: Row, d: Direction) => (100 * r.europe.lists[d]) / listTotals[d];
/** What the sorts and the filters read, by row: numbers, larger first unless the sort says otherwise. */
export const rowData = Object.fromEntries(entries.map((r) => [rowId(r), {
  lista: listCount(proposals(r)), zgjedhur: won(r), mire: proposals(r).length * won(r), qytete: citiesOf(r).length, flamingo: r.flamingo.filter(demanded).length, kosto: r.europe.cost ?? 9,
  bashki: r.cities ?? -1, gjithe: Math.min(...directionKeys.map((d) => shareOf(r, d))),
  ...Object.fromEntries(directionKeys.map((d) => [d, shareOf(r, d)])), tjeter: unalignedShare(proposals(r)),
}]));
/** The parties shown per side before the rest is folded; the lists do the same (`firstRows` below). */
export const TOP = 20;
/** How strong the pink of a row's left edge is, in % of the colour: flattened a little, so that the many policies with few proposals still differ. */
export const most = Math.max(...entries.map((r) => proposals(r).length));
export const heat = (n: number) => Math.round(100 * (n / most) ** .65);
export const recOf = new Map(recommendations.map((r) => [r.id, r]));
export const titleOf = new Map(rows.map((r) => [r.key, r.title]));
export const listData = JSON.stringify({ rows: rowData, costs: costLabels, camps, total: policies.length, proposals: Object.fromEntries(entries.map((r) => [rowId(r), proposals(r).map((p) => position.get(p))])), basics: Object.fromEntries(groupKeys.map((k) => [k, `${groups[k].yes}, jo ${groups[k].no}`])) }).replace(/</g, '\\u003c');
export interface Filter { key: string; label?: string; options: string[][] }
/** A dropdown holds one filter, or several under their own headings. */
export const dropdowns: { label: string; hint?: string; filters: Filter[] }[] = [
  { label: 'Lloji', hint: '“Të përshtatura” janë ato që Plani27 i ka shkruar për bashkitë shqiptare. Idetë nga Evropa nuk i kemi përshtatur ende; kjo nuk do të thotë se vlejnë më pak.', filters: [{ key: 'lloji', options: [['tona', 'Të përshtatura për Shqipërinë'], ['kerkese', '🦩 Kërkesë e protestës'], ['tjera', 'Ide nga Evropa']] }] },
  { label: 'Tema', filters: [{ key: 'tema', options: Object.entries(themes) }] },
  { label: 'Profili', hint: 'Lloji i qytetit tregon politikat që u duhen sidomos atyre qyteteve; të tjerat vlejnë njësoj për të gjitha.', filters: [
    { key: 'madhesia', label: 'Madhësia', options: sizeKeys.map((k) => [k, `${sizes[k].label}, ${sizes[k].range}`]) },
    { key: 'profili', label: 'Lloji i qytetit', options: profileKeys.map((k) => [k, profiles[k].label]) },
  ] },
  { label: 'Përparësia', hint: 'Politikat që e përmendin grupin, janë bërë për të ose i duhen më shumë se të tjerëve. Vlerësim i Planit27, pa kontroll nga ekspertët.', filters: [{ key: 'grupet', options: [['te-gjithe', 'Për të gjithë njësoj'], ...socialGroupKeys.map((k) => [k, socialGroups[k]])] }] },
  { label: 'Parimi', filters: [{ key: 'parimi', options: flamingoKeys.map((k) => [k, flamingoPrinciples[k].label]) }] },
  { label: 'Krahu', hint: 'Krahu që e propozon dukshëm më shpesh se të tjerët. Te “Të pavarur dhe të tjerë” janë kandidatët e pavarur, listat vendore dhe partitë pa krah të qartë.', filters: [{ key: 'mbeshtet', options: [...sideDirections.map((k) => [k, sides[k].label]), ['tjeter', sides.tjeter.label], ['gjithe', 'Të katër krahët']] }] },
];
/** What the search looks in besides the title: fetched when somebody searches (/data/politikat-kerkimi.json). */
export const searchTexts = () => Object.fromEntries(entries.map((r) => [rowId(r), textOf(r)]));
/** The proposals of a policy, for its popup. */
export const proposalsJson = (r: Row) => JSON.stringify(proposals(r).map(rowOf)).replace(/</g, '\\u003c');
