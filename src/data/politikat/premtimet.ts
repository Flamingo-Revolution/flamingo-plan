/**
 * What candidates in Albanian local elections proposed before (the rows of data/politikat.csv from Albania), whether they were elected
 * (garat.csv) and what came of it, for /politikat/premtuar/ and the policies of /<city>/. Two separate signs, never mixed into one verdict:
 * what a tracker found (Faktoje, in `shenime`), and whether the figure of the need the policy answers was still weak during the mandate.
 * The need, its figures and their limits are those of the programmes (needs.csv, rules.csv), on the borders the mayor governed: the 61 old bashki.
 */
import factsCsv from '../../../data/generated/layers/facts.csv?raw';
import verdictsCsv from '../../../data/sources/politikat/premtimet-faktoje.csv?raw';
import smpCsv from '../../../data/sources/amvv/smp-2024.csv?raw';
import { cities, fmt } from '../bashkite/cities.ts';
import { partsOf } from '../bashkite/reform.ts';
import { csvRows } from '../csv.ts';
import { measures, otherPolicies, policies, type Kept, type Policy } from './politikat.ts';
import { needs, type Limit } from './rregullat.ts';

/** From here a need is strong, as in rules.py. */
const STRONG = 0.67;
/** Only what an institution measured and a bashki can change: not the map (a gap in it is no proof), nor age, income or poverty. */
const answerable = (id: string) => (id.startsWith('smp:') && !/ndihma_ekonomike|te_ardhurat/.test(id)) || ['services.class_size', 'infrastructure.piped_water_share'].includes(id) || id.startsWith('governance.');

const values = new Map<string, { value: number; year: number }>();
const slugs = new Set(cities.map((c) => c.slug));
for (const r of csvRows(smpCsv, 'smp-2024.csv')) if (r.vlera !== '') values.set(`smp:${r.tregues}|${r.slug}`, { value: Number(r.vlera), year: 2024 });
for (const r of csvRows(factsCsv, 'layers/facts.csv')) if (!r.proxy && r.source !== 'osm' && slugs.has(r.place) && r.value !== '' && Number.isFinite(Number(r.value))) values.set(`${r.variable}|${r.place}`, { value: Number(r.value), year: Number(r.year) });
const degree = (x: number, none: Limit, full: Limit) => Math.max(0, Math.min(1, (x - none.value) / (full.value - none.value)));

export interface Sign { need: string; figures: { name: string; value: string; year: number; source: string }[]; /** Measured after the mayor left: no sign of their work. */ after: boolean }
/** In politikat.csv the promises are in English. Those Faktoje checked are shown in its own Albanian words. */
const lastRows = csvRows(verdictsCsv, 'premtimet-faktoje.csv').filter((r) => r.i_fundit === 'po');
const inAlbanian = new Map(lastRows.flatMap((r) => r.propozimi.split(';').map((id) => [id, r.premtimi] as const)));
/** One verdict on two of our rows is one promise: both carry the first one's id, so that it is counted once. */
const sameAs = new Map(lastRows.flatMap((r) => r.propozimi.split(';').map((id, _, ids) => [id, ids[0]] as const)));
const partyNames: Record<string, string> = { 'Socialist Party': 'Partia Socialiste', 'House of Freedom': 'Shtëpia e Lirisë', 'Democratic Party': 'Partia Demokratike', 'Alliance for European Albania': 'Aleanca për Shqipërinë Europiane', 'Centre-right candidate': 'Kandidat i qendrës së djathtë', 'Together We Win': 'Bashkë Fitojmë', 'European Ecological Alliance': 'Aleanca Ekologjike Europiane' };
const partyOf = (p: Policy) => partyNames[p.party] ?? p.party.replace(/^Independent\b/, 'I pavarur');

export interface PastPromise { /** The same for two rows that are one promise. */ key: string; /** In Albanian where a source has it, otherwise in English. */ text: string; albanian: boolean; party: string; policy: Policy; slug: string; city: string; state: Kept | 'pa-kontroll' | 'humbi'; /** Needs still strong after the election. */ low: Sign[] }

const signsOf = (id: string, slug: string, p: Policy): Sign[] => needs.filter((n) => n.policies.some((x) => x.id === id)).flatMap((n) => {
  const own = n.figures.filter((f) => answerable(f.indicator.id)).flatMap((f) => {
    const v = values.get(`${f.indicator.id}|${slug}`);
    return v && v.year > Number(p.year) ? [{ f, ...v, degree: degree(v.value, f.none, f.full) }] : [];
  });
  if (!own.length || own.reduce((s, x) => s + x.degree, 0) / own.length < STRONG) return [];
  return [{ need: n.name, after: p.until !== undefined && own.some((x) => x.year >= p.until!),
    figures: own.map(({ f, value, year }) => ({ name: f.indicator.name, value: `${fmt(value, 1)}${f.indicator.unit.startsWith('%') ? '%' : ` ${f.indicator.unit}`}`, year, source: f.indicator.source })) }];
});

const slugOf = new Map([...cities.map((c) => [c.name, c.slug] as const), ['Tirana', 'tirane'], ['Vau i Dejës', 'vau-dejes']]);
const nameOf = new Map(cities.map((c) => [c.slug, c.name]));
const promiseOf = (id: string, p: Policy): PastPromise => {
  const slug = slugOf.get(p.city) ?? (() => { throw new Error(`politikat.csv (${p.id}): bashkia "${p.city}" nuk njihet`); })();
  return { key: sameAs.get(p.id) ?? p.id, text: inAlbanian.get(p.id) ?? p.text, albanian: inAlbanian.has(p.id), party: partyOf(p), policy: p, slug, city: nameOf.get(slug)!, state: !p.won ? 'humbi' : p.kept ?? 'pa-kontroll', low: p.won ? signsOf(id, slug, p) : [] };
};
/** Elected, and either found not kept or the need still strong while in office. */
export const weak = (p: PastPromise) => p.state === 'jo' || p.low.some((s) => !s.after);
const order = (a: PastPromise, b: PastPromise) => Number(b.policy.won ?? false) - Number(a.policy.won ?? false) || b.policy.year.localeCompare(a.policy.year) || a.city.localeCompare(b.city, 'sq');

export interface Promised { id: string; title: string; theme: string; ours: boolean; promises: PastPromise[] }
const inAlbania = policies.filter((p) => p.country === 'Albania');
const group = (id: string, title: string, theme: string, ours: boolean, from: Policy[]): Promised => ({ id, title, theme, ours, promises: from.filter((p) => p.country === 'Albania').map((p) => promiseOf(id, p)).sort(order) });
export const promised: Promised[] = [
  ...measures.map((m) => group(m.id, m.title, m.theme, true, m.policies)),
  ...otherPolicies.map((o) => group(o.id, o.title, o.theme, false, o.policies)),
].filter((x) => x.promises.length).sort((a, b) => b.promises.length - a.promises.length || a.title.localeCompare(b.title, 'sq'));
const grouped = new Set(promised.flatMap((x) => x.promises.map((p) => p.policy)));
/** Those that name no policy, so that none is left out. */
export const unnamed = inAlbania.filter((p) => !grouped.has(p)).map((p) => promiseOf('', p)).sort(order);

/** Faktoje's reports (premtimet-faktoje.csv): some promises were checked twice, and only the last verdict counts. It must be the one in politikat.csv, for the same mayor. */
const byId = new Map(inAlbania.map((p) => [p.id, p]));
export const verdicts = csvRows(verdictsCsv, 'premtimet-faktoje.csv').map((r) => {
  const ids = r.propozimi.split(';');
  for (const id of ids) {
    const p = byId.get(id), fail = (what: string): never => { throw new Error(`premtimet-faktoje.csv, rreshti ${r._line} (${id}): ${what}`); };
    if (!p) fail('propozimi mungon te politikat.csv');
    if (p!.candidate !== r.kryetari) fail(`kryetari "${r.kryetari}" nuk është "${p!.candidate}"`);
    if (r.i_fundit === 'po' && p!.kept !== r.verdikti) fail(`verdikti "${r.verdikti}" nuk është "${p!.kept}"`);
  }
  return { ids, mayor: r.kryetari, slug: r.bashkia, verdict: r.verdikti as Kept, last: r.i_fundit === 'po', elected: r.zgjedhur !== '' };
});
/** One verdict on two of our rows is one promise: the others are left out of every count. */
const repeated = new Set(verdicts.filter((v) => v.last).flatMap((v) => v.ids.slice(1)).filter((id) => !verdicts.some((v) => v.last && v.ids[0] === id)));
/** Each promise once: one can stand behind two policies. */
const single = [...new Map([...promised.flatMap((x) => x.promises), ...unnamed].map((p) => [p.policy.id, p])).values()].filter((p) => !repeated.has(p.policy.id));
const count = (s: PastPromise['state']) => single.filter((p) => p.state === s).length;
export const totals = { all: single.length, won: single.filter((p) => p.policy.won).length, po: count('po'), pjeserisht: count('pjeserisht'), jo: count('jo'), unchecked: count('pa-kontroll') };

const uniq = (xs: string[]) => [...new Set(xs)];
export interface Ratio { name: string; detail: string; po: number; pjeserisht: number; jo: number; checked: number; unchecked: number }
/** Kept out of checked, for each elected mayor or each party. Those with no checked promise come last: all of theirs is unknown. */
const ratios = (key: (p: PastPromise) => string, detail: (ps: PastPromise[]) => string): Ratio[] => {
  const groups = new Map<string, PastPromise[]>();
  for (const p of single) if (p.policy.won && key(p)) groups.set(key(p), [...(groups.get(key(p)) ?? []), p]);
  return [...groups].map(([name, ps]) => {
    const n = (s: PastPromise['state']) => ps.filter((p) => p.state === s).length, unchecked = n('pa-kontroll');
    return { name, detail: detail(ps), po: n('po'), pjeserisht: n('pjeserisht'), jo: n('jo'), checked: ps.length - unchecked, unchecked };
  }).sort((a, b) => Number(!a.checked) - Number(!b.checked) || (!a.checked ? b.unchecked - a.unchecked : 0) || b.po / b.checked - a.po / a.checked || b.pjeserisht / b.checked - a.pjeserisht / a.checked || b.checked - a.checked || a.name.localeCompare(b.name, 'sq'));
};
const partyName = (p: PastPromise) => p.party;
export const byMayor = ratios((p) => p.policy.candidate, (ps) => `${uniq(ps.map((p) => p.city)).join(', ')} · ${uniq(ps.map(partyName)).join(', ')} · ${uniq(ps.map((p) => p.policy.year)).sort().join(', ')}`);
export const byParty = ratios(partyName, (ps) => { const n = new Set(ps.map((p) => p.policy.candidate)).size; return n === 1 ? 'një kryetar' : `${n} kryetarë`; });

/** What came of the promises of elected mayors in some of the 61 old bashki. The ratio is kept in full out of checked; those nobody checked stay out of it. */
export const keptIn = (slugs: string[]) => {
  const own = single.filter((p) => p.policy.won && slugs.includes(p.slug)), n = (s: PastPromise['state']) => own.filter((p) => p.state === s).length;
  const found = own.filter((p) => p.state !== 'pa-kontroll');
  const by = [...new Set(found.map((p) => `${p.policy.candidate || 'kryetari i zgjedhur'} ${p.policy.year}`))].sort((a, b) => a.slice(-4).localeCompare(b.slice(-4)));
  return { po: n('po'), pjeserisht: n('pjeserisht'), jo: n('jo'), unchecked: n('pa-kontroll'), checked: found.length, all: own.length, by };
};

/** How much is unknown: the promises of elected mayors that nobody checked, out of all of theirs. "11 nga 22 (50%)". */
export const unknownOf = (k: { unchecked: number; all: number }) => `${k.unchecked} nga ${k.all} (${Math.round((100 * k.unchecked) / k.all)}%)`;

/** Every policy promised before in a bashki or in one it is merged from, whether it is suggested there or not; those of elected candidates first; last, the promises that name no policy. */
export const promisedIn = (slug: string): Promised[] => {
  const own = [slug, ...partsOf(slug)], made = (x: Promised) => x.promises.filter((p) => p.policy.won).length;
  return [...promised, { id: 'pa-politike', title: 'Premtime ende pa politikë', theme: '', ours: false, promises: unnamed }]
    .map((x) => ({ ...x, promises: x.promises.filter((p) => own.includes(p.slug)) })).filter((x) => x.promises.length)
    .sort((a, b) => Number(a.id === 'pa-politike') - Number(b.id === 'pa-politike') || made(b) - made(a) || b.promises.length - a.promises.length);
};
/** The policies of `promisedIn` by what came of them, each once, in the first group that one of its promises belongs to: what the elected left undone comes first. */
export const byOutcome = (list: Promised[]) => {
  const some = (x: Promised, ...s: PastPromise['state'][]) => x.promises.some((p) => s.includes(p.state));
  const kinds: { id: string; label: string; about: string; is: (x: Promised) => boolean }[] = [
    { id: 'pa-rezultat', label: 'U zgjodhën, por pa rezultat', about: 'I zgjedhuri nuk e mbajti premtimin sipas Faktoje, ose nevoja mbeti e fortë gjatë mandatit.', is: (x) => x.promises.some(weak) },
    { id: 'u-mbajt', label: 'U mbajtën, plotësisht ose pjesërisht', about: 'Sipas kontrollit të Faktoje.', is: (x) => some(x, 'po', 'pjeserisht') },
    { id: 'pa-kontroll', label: 'U zgjodhën, pa kontroll', about: 'Nuk kemi gjetur kush e ka verifikuar; nuk do të thotë se premtimi nuk u mbajt.', is: (x) => some(x, 'pa-kontroll') },
    { id: 'humbi', label: 'Nga kandidatë që nuk u zgjodhën', about: '', is: () => true },
  ];
  const named = list.filter((x) => x.id !== 'pa-politike'), rest = list.filter((x) => x.id === 'pa-politike');
  return [...kinds.map(({ is, ...k }) => ({ ...k, items: named.filter((x) => kinds.find((o) => o.is(x))!.is === is) })), { id: 'pa-politike', label: 'Ende pa politikë', about: '', items: rest }].filter((g) => g.items.length);
};
/** Who promised it and when, the elected first, for a closed row. */
export const promisers = (ps: PastPromise[]) => {
  const years = new Map<string, Set<string>>();
  for (const { policy: p, city } of ps) { const who = p.candidate || p.party || city; years.set(who, (years.get(who) ?? new Set()).add(p.year)); }
  const all = [...years].map(([who, ys]) => `${who} ${[...ys].sort().join(' dhe ')}`), rest = all.length - 3;
  return all.slice(0, 3).join(', ') + (rest > 0 ? ` dhe ${rest} ${rest === 1 ? 'tjetër' : 'të tjerë'}` : '');
};
/** Promised before in this bashki, or in one it is merged from. */
export const promisedHere = (id: string, slug: string): PastPromise[] => {
  const own = [slug, ...partsOf(slug)];
  return promised.find((x) => x.id === id)?.promises.filter((p) => own.includes(p.slug)) ?? [];
};
export const stateLabels: Record<PastPromise['state'], string> = { po: 'U mbajt', pjeserisht: 'U mbajt pjesërisht', jo: 'Nuk u mbajt', 'pa-kontroll': 'Pa kontroll', humbi: 'Nuk u zgjodh' };
/** The semaphore: green, yellow, red, and grey for what nobody checked. A candidate who lost has no colour. */
export const stateColors: Record<Exclude<PastPromise['state'], 'humbi'>, string> = { po: '#2e8b57', pjeserisht: '#e0a81f', jo: '#c0392b', 'pa-kontroll': '#b4bbc5' };
