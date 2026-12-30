/**
 * The two matrices of /metodologjia/matrica/: policy × indicator and bashki × indicator. Written by `npm run analysis` (rules.py)
 * (data/generated/rules/) from the rules in scripts/local_elections/countries/albania/ (indicators.csv, needs.csv, rules.csv).
 * The rules themselves, for /metodologjia/matrica/rregullat/, are read from needs.csv and rules.csv.
 */
import linksCsv from '../../../data/generated/rules/links.csv?raw';
import figuresCsv from '../../../data/generated/rules/figures.csv?raw';
import indicatorsCsv from '../../../data/generated/rules/indicators.csv?raw';
import needsCsv from '../../../scripts/local_elections/countries/albania/needs.csv?raw';
import rulesCsv from '../../../scripts/local_elections/countries/albania/rules.csv?raw';
import { csvRows } from '../csv.ts';
import { columns as shownProfiles, rows as cityRows } from '../bashkite/matrica.ts';
import { ideas, measures, profilesById, ruralFirst, sizeKeys, sizesById, themes } from './politikat.ts';
import { recommendations } from './catalogue.ts';

export const sources: Record<string, string> = {
  osm: 'OpenStreetMap', 'osm-pikat': 'OpenStreetMap, dhjetor 2026', 'instat-lejet': 'Lejet e ndërtimit, INSTAT', 'keep-eu': 'keep.eu', 'donatoret-2023': 'Raporti i AMVV për donatorët 2021–2023',
  'smp-2024': 'Performanca e bashkive (SMP 2024)', 'census-2023': 'Censi 2023', 'migration-survey-2024': 'Anketa e migracionit 2024, INSTAT dhe Banka Botërore', 'instat-ry-2024': 'Vjetari i INSTAT-it',
  'instat-ndermarrjet-2025': 'Regjistri i bizneseve, INSTAT', 'lfs-2025': 'Tregu i punës 2025, INSTAT', 'shssh-2024': 'Shërbimi Social Shtetëror',
  'issh-2024': 'Sigurimet Shoqërore', 'bashki-budgets': 'Buxhetet e bashkive 2026', 'transfertat-2026': 'Transfertat e shtetit 2026',
  urbanizimi: 'Shkalla e urbanizimit, INSTAT', editorial: 'Dosja', dosja: 'Problematikat', 'klsh-spitalet': 'KLSH, auditimi i FSDKSH-së 2025', 'mshms-vakancat': 'Ministria e Shëndetësisë, vendet e shpallura', chelsa: 'CHELSA V2.1, klima 1981–2010', akpt: 'AKPT', 'osm-population': 'OpenStreetMap', 'kqz-2023': 'KQZ 2023', 'kqz-2025': 'KQZ 2025',
};
export interface Indicator { id: string; short: string; name: string; theme: string; unit: string; regional: boolean; role: string; source: string; note: string; need: string; cities: number;
  /** The target: the average of the ten best bashki, or a norm or law (`synimi` in needs.csv, target() in rules.py). None for what no bashki can move. */ aim?: number; norm: boolean; /** From no need to full need, with the target in it. */ from: string; to: string }
const all: Indicator[] = csvRows(indicatorsCsv, 'rules/indicators.csv').map((r) => ({
  id: r.id, short: r.shkurt, name: r.emri, theme: r.tema, unit: r.njesia, regional: r.niveli === 'qark', role: r.roli,
  source: r.burimi.split(';').filter(Boolean).map((s) => {
    if (!(s in sources)) throw new Error(`rules/indicators.csv, rreshti ${r._line}: burimi "${s}" nuk ka emër te rregullat.ts`);
    return sources[s];
  }).join(', '), note: r.shenime, need: r.nevoja, cities: Number(r.bashki_me_shifer),
  aim: r.synimi && r.nga[0] !== 'p' ? Number(r.nga) : undefined, norm: r.synimi === 'norma', from: r.nga, to: r.plote,
}));

export interface Figure { value: number; degree: number | null; detail: string }
/** Indicator → bashki → its figure. */
export const figures = new Map<string, Map<string, Figure>>();
for (const r of csvRows(figuresCsv, 'rules/figures.csv')) {
  if (!figures.has(r.treguesi)) figures.set(r.treguesi, new Map());
  figures.get(r.treguesi)!.set(r.place, { value: Number(r.vlera), degree: r.shkalla === '' ? null : Number(r.shkalla), detail: r.hollesi });
}

/** Row groups, in the order of the themes; then who lives there, elections, and what a city is (the conditions). */
const groupOf = (i: Indicator) => (i.role === 'kusht' ? 'qyteti' : /KQZ/.test(i.source) ? 'zgjedhjet' : i.theme || 'popullsia');
const groups = [...Object.entries(themes).map(([key, label]) => ({ key, label })),
  { key: 'popullsia', label: 'Popullsia dhe territori' }, { key: 'zgjedhjet', label: 'Zgjedhjet' }, { key: 'qyteti', label: 'Kushte: çfarë është bashkia' }];
/** The rows of a matrix: the indicators with figures that `keep` lets in, by group. */
export const groupsOf = (keep: (i: Indicator) => boolean) => groups
  .map((g) => ({ ...g, rows: all.filter((i) => figures.has(i.id) && groupOf(i) === g.key && keep(i)) })).filter((g) => g.rows.length);

type Role = 'nevoje' | 'kusht' | 'sqaron' | 'lloji' | 'zgjedhje' | 'pa-te-dhena';
const links = csvRows(linksCsv, 'rules/links.csv').map((r) => ({ policy: r.politika, role: r.roli as Role, need: r.nevoja, indicator: r.treguesi, why: r.pse }));
const titles = new Map([
  ...recommendations.map((r) => [r.id, r.title] as const), ...measures.map((m) => [m.id, m.title] as const), ...ideas.map((i) => [i.id, i.title] as const),
]);
const themeOf = new Map([...measures, ...ideas].map((m) => [m.id, m.theme]));
/** The badges of both matrices: the profiles of /metodologjia/profilet/, and inland, which policies are tagged with but that page leaves out. */
export const profileBadges = [...shownProfiles.map((c) => ({ key: c.key, label: c.label, color: c.color, letter: c.letter })),
  { key: 'brendshme', label: 'Pa det, industri a kufi', color: '#6b7280', letter: 'B' }];
/** Every bashki with its badges; inland as in politikat.ts: no coast, industry or border. */
export const bashkite = cityRows.map(({ city, has }) => ({ city, profile: [...has, ...(['port', 'industrial', 'kufitar'].some((k) => has.has(k)) ? [] : ['brendshme'])] }));
/** The policy's own profiles, as keys of the badges: the sizes it is limited to and the kinds of city it matters most to; empty when it suits any. */
const profileOf = (id: string) => {
  const own = sizesById.get(id) ?? [], kinds: string[] = profilesById.get(id) ?? [];
  const keys = shownProfiles.filter((c) => (c.size ? (own.length < sizeKeys.length && own.includes(c.size)) || (c.size === 'rural' && ruralFirst.has(id)) : kinds.includes(c.kind!))).map((c) => c.key);
  return kinds.includes('brendshme') ? [...keys, 'brendshme'] : keys;
};
const needRows = csvRows(needsCsv, 'needs.csv');
/** Need → what to look for, when no figure shows it. */
const unseen = new Map(needRows.filter((r) => !r.treguesi).map((r) => [r.nevoja, r.pse]));
export const policyRows = [...new Set(links.map((l) => l.policy))].map((id) => {
  const own = links.filter((l) => l.policy === id), title = titles.get(id);
  if (!title) throw new Error(`rules/links.csv: politika "${id}" nuk ka titull`);
  const by = (role: Role) => own.filter((l) => l.role === role);
  const cells = new Map(own.filter((l) => l.indicator && ['nevoje', 'kusht', 'sqaron'].includes(l.role)).map((l) => [l.indicator, l]));
  // a policy with no theme of its own is filed under that of its first figure
  const theme = themeOf.get(id) || all.find((i) => i.id === by('nevoje')[0]?.indicator)?.theme || 'qeverisja';
  const measured = by('nevoje').some((l) => l.indicator), choice = by('zgjedhje')[0]?.why;
  // the data can be missing for the policy itself or for the need it answers
  const missing = by('pa-te-dhena')[0]?.why ?? (measured ? undefined : by('nevoje').map((l) => unseen.get(l.need)).find(Boolean));
  if ([measured, choice, missing].filter(Boolean).length !== 1) throw new Error(`rules/links.csv: politika "${id}" duhet të ketë vetëm një: tregues, zgjedhje ose të dhëna që mungojnë`);
  return { id, title, theme, profile: profileOf(id), cells, measured, choice, missing };
}).sort((a, b) => Object.keys(themes).indexOf(a.theme) - Object.keys(themes).indexOf(b.theme) || Number(!a.measured) - Number(!b.measured) || a.title.localeCompare(b.title, 'sq'));
const linkedTo = new Map<string, number>();
for (const p of policyRows) for (const i of p.cells.keys()) linkedTo.set(i, (linkedTo.get(i) ?? 0) + 1);
export const policiesOn = (indicator: string) => linkedTo.get(indicator) ?? 0;

/** Figures no policy uses, with the reason. */
export const unused = all.filter((i) => !policiesOn(i.id));

/** A limit of a rule. `share`: the limit is not a number we set but the figure that this % of the bashki are below (`p75` in the files). */
export interface Limit { value: number; share?: number }
export interface NeedFigure { indicator: Indicator; why: string; none: Limit; full: Limit }
const indicatorOf = (id: string) => all.find((i) => i.id === id) ?? (() => { throw new Error(`Rregullat: treguesi "${id}" nuk gjendet te rules/indicators.csv`); })();
/** As degree() in rules.py: percentiles of the bashki that have the figure, with straight lines between them. */
const limitOf = (text: string, id: string): Limit => {
  if (text[0] !== 'p') return { value: Number(text) };
  const share = Number(text.slice(1)), v = [...figures.get(id)!.values()].map((f) => f.value).sort((a, b) => a - b);
  const at = (share / 100) * (v.length - 1), low = Math.floor(at);
  return { value: v[low] + (at - low) * ((v[low + 1] ?? v[low]) - v[low]), share };
};
const ruleRows = csvRows(rulesCsv, 'rules.csv');
const titleOf = (id: string) => titles.get(id) ?? id;
/** Every need: the figures that show it, from no need to full need, and the policies it opens. `missing`: what to look for when no figure shows it. */
export const needs = [...new Set(needRows.map((r) => r.nevoja))].map((id) => {
  const own = needRows.filter((r) => r.nevoja === id);
  return {
    id, name: own[0].emri, theme: own[0].tema, missing: own.find((r) => !r.treguesi)?.pse,
    figures: own.filter((r) => r.treguesi).map((r): NeedFigure => ({ indicator: indicatorOf(r.treguesi), why: r.pse, none: limitOf(indicatorOf(r.treguesi).from, r.treguesi), full: limitOf(indicatorOf(r.treguesi).to, r.treguesi) })),
    policies: ruleRows.filter((r) => r.roli === 'nevoje' && r.cfare === id).map((r) => ({ id: r.politika, title: titleOf(r.politika), why: r.pse })),
  };
});
/** The other rules, a row per policy and kind: what must hold, the kinds of city it is for (`lloji`: only them; `profili`, from politikat.csv: them first), the figures that only help decide how or where, and why no figure opens it. */
export interface OtherRule { id: string; policy: string; theme: string; role: Exclude<Role, 'nevoje'> | 'profili'; why: string; indicator?: Indicator; none?: Limit; full?: Limit; kinds?: string[] }
const otherOrder = ['kusht', 'lloji', 'sqaron', 'pa-te-dhena', 'zgjedhje'];
const kindLabel = (k: string) => profileBadges.find((x) => x.key === k)?.label ?? k;
/** A policy with a `lloji` rule is for those kinds only, so its `profili` says nothing more. */
const profileRule = (p: (typeof policyRows)[number]): OtherRule[] => {
  const kinds = [...(ruralFirst.has(p.id) ? ['rurale'] : []), ...(profilesById.get(p.id) ?? []).filter((k) => (k as string) !== 'rural')];
  return !kinds.length || ruleRows.some((r) => r.politika === p.id && r.roli === 'lloji') ? []
    : [{ policy: p.title, theme: p.theme, role: 'profili', why: 'Ka përparësi në këto bashki, por vlen edhe gjetkë', kinds: kinds.map(kindLabel) }];
};
export const otherRules = policyRows.flatMap((p) => [...profileRule(p), ...ruleRows.filter((r) => r.politika === p.id && r.roli !== 'nevoje')
  .sort((a, b) => otherOrder.indexOf(a.roli) - otherOrder.indexOf(b.roli))
  .map((r): OtherRule => ({
    id: p.id, policy: p.title, theme: p.theme, role: r.roli as OtherRule['role'], why: r.pse,
    ...(r.roli === 'kusht' || r.roli === 'sqaron' ? { indicator: indicatorOf(r.cfare) } : {}),
    ...(r.roli === 'kusht' ? { none: limitOf(r.nga, r.cfare), full: limitOf(r.plote, r.cfare) } : {}),
    ...(r.roli === 'lloji' ? { kinds: r.cfare.split(';').map(kindLabel) } : {}),
  }))]);
