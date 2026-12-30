/**
 * What candidates in European cities proposed (2004–2026), and the four directions a Flamingo programme can take from it.
 * Data: data/politikat.csv, our policies and the European ones in one file (see data/sources/politikat/README.md). A measure's direction is not written by hand: it is counted, from which
 * party lists proposed it. A bad row stops the build.
 */
import policiesCsv from '../../../data/politikat.csv?raw';
import partiesCsv from '../../../data/sources/politikat/partite.csv?raw';
import racesCsv from '../../../data/sources/politikat/garat.csv?raw';
import socialCsv from '../../../data/sources/politikat/grupet.csv?raw';
import profilesCsv from '../../../data/sources/politikat/profilet-bashkive.csv?raw';
import unitsCsv from '../../../data/sources/politikat/njesite-urbanizimi.csv?raw';
import smpCsv from '../../../data/sources/amvv/smp-2024.csv?raw';
import variablesCsv from '../../../data/generated/layers/variables.csv?raw';
import { costLabels, flamingoKeys, frameworkKeys, type CostBand, type FlamingoKey, type FrameworkKey } from './catalogue.ts';
import { groupKeys, type GroupKey } from './groups.ts';
import { csvRows } from '../csv.ts';
import { socialGroupKeys } from '../../scoring.ts';
import { censusPopulation2023 } from '../bashkite/population.ts';
import { publicServices, type PublicService } from './kompetencat.ts';

export type Direction = 'majtas' | 'gjelber' | 'qender' | 'djathtas';
/** In alphabetical order of their label, so none comes first by choice. */
export const directions: Record<Direction, { label: string; lists: string; color: string }> = {
  djathtas: { label: 'Flamingo djathtas', lists: 'të djathta', color: '#2f6db5' },
  gjelber: { label: 'Flamingo i gjelbër', lists: 'të gjelbra', color: '#2e8b57' },
  majtas: { label: 'Flamingo majtas', lists: 'të majta', color: '#c8452f' },
  qender: { label: 'Flamingo në qendër', lists: 'të qendrës e liberale', color: '#b8860b' },
};
export const directionKeys = Object.keys(directions) as Direction[];

export const themes: Record<string, string> = {
  transporti: 'Transporti publik', rruget: 'Rrugët dhe parkimi', strehimi: 'Strehimi', familja: 'Familja, shkolla dhe shëndeti',
  siguria: 'Siguria', mjedisi: 'Mjedisi dhe gjelbërimi', infrastruktura: 'Infrastruktura dhe pastërtia', ekonomia: 'Taksat dhe ekonomia', qeverisja: 'Qeverisja dhe lagjja',
};

export interface Policy { id: string; city: string; country: string; year: string; candidate: string; party: string; family: string; camps: Direction[]; text: string; url: string; services: PublicService[];
  /** Whether the candidate became mayor (or headed the city government) in that election (garat.csv); undefined: no such race, or no source found. */
  won?: boolean; /** The year they left office, when known. */ until?: number; /** Where the result comes from. */ result?: string; raceNote?: string;
  /** What a promise tracker found (Faktoje, Instituti GAP, Democracy Plus), read from `shenime`. */ kept?: Kept; keptBy?: string }
export type Kept = 'po' | 'pjeserisht' | 'jo';

const split = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);
const parties = new Map(csvRows(partiesCsv, 'partite.csv').map((r) => {
  const camps = split(r.krahu);
  for (const c of camps) if (!(c in directions)) throw new Error(`partite.csv, rreshti ${r._line}: krahu "${c}" nuk njihet`);
  return [`${r.shteti}|${r.partia}`, { family: r.familja, camps: camps as Direction[] }];
}));
const all = csvRows(policiesCsv, 'politikat.csv');
const ids = new Set<string>();
for (const r of all) {
  const fail = (what: string): never => { throw new Error(`politikat.csv, rreshti ${r._line}: ${what}`); };
  if (!['plani27', 'tjeter', 'evrope'].includes(r.lloji)) fail(`lloji "${r.lloji}" duhet plani27, tjeter ose evrope`);
  if (!r.id || ids.has(r.id)) fail(`id "${r.id}" mungon ose përsëritet`);
  if (!r.titulli) fail('mungon titulli');
  ids.add(r.id);
}
const ours = all.filter((r) => r.lloji === 'plani27');

/** Race → its result, one row per candidate or list. */
const races = new Map<string, Record<string, string>>();
for (const r of csvRows(racesCsv, 'garat.csv')) {
  const fail = (what: string): never => { throw new Error(`garat.csv, rreshti ${r._line}: ${what}`); }, key = [r.shteti, r.viti, r.qyteti, r.kandidati, r.partia].join('|');
  if (!['po', 'jo', ''].includes(r.fitoi)) fail(`fitoi "${r.fitoi}" duhet po, jo ose bosh`);
  if (r.fitoi && !/^https?:/.test(r.burimi)) fail('rezultati duhet të ketë burim');
  if (r.deri && !/^\d{4}$/.test(r.deri)) fail(`deri "${r.deri}" duhet një vit`);
  if (races.has(key)) fail('kandidati përsëritet');
  races.set(key, r);
}
const raceless = new Set<string>();
const raceOf = (r: Record<string, string>) => {
  const key = [r.shteti, r.viti, r.qyteti, r.kandidati, r.partia].join('|'), own = races.get(key);
  if (!own) raceless.add(key);
  return { won: own?.fitoi ? own.fitoi === 'po' : undefined, until: own?.deri ? Number(own.deri) : undefined, result: own?.burimi || undefined, raceNote: own?.shenim || undefined };
};
/** The trackers' own words, the negative ones first: "e pambajtur" and "nuk ka filluar" contain the others. */
const keptOf = (note: string): Pick<Policy, 'kept' | 'keptBy'> => {
  if (!/Gjendja/.test(note)) return {};
  const kept = /e pambajtur|nuk ka filluar/.test(note) ? 'jo' : /pjesërisht|gjysmë|e filluar/.test(note) ? 'pjeserisht' : /e mbajtur|e përfunduar/.test(note) ? 'po' : undefined;
  return kept ? { kept, keptBy: note.match(/Gjendja sipas ([^:]+):/)?.[1] ?? 'Instituti GAP' } : {};
};

/** Rows the workbook itself says not to cite, and satire, are left out (`perdoret` = jo). */
export const policies: Policy[] = all.filter((r) => r.lloji === 'evrope' && r.perdoret === 'po').map((r) => {
  const party = parties.get(`${r.shteti}|${r.partia}`);
  if (!party) throw new Error(`politikat.csv, rreshti ${r._line}: partia "${r.partia}" (${r.shteti}) mungon te partite.csv`);
  const services = [r.kompetenca, ...split(r.kompetenca_tjera)].map((id) => publicServices.find((s) => s.id === id) ?? (() => { throw new Error(`politikat.csv, rreshti ${r._line} (${r.id}): kompetenca "${id}" mungon te kompetencat.csv`); })());
  return { id: r.id, services, city: r.qyteti, country: r.shteti, year: r.viti, candidate: r.kandidati, party: r.partia, ...party, text: r.titulli, url: r.burimi, ...raceOf(r), ...keptOf(r.shenime) };
});
if (raceless.size) console.warn(`garat.csv: mungojnë ${raceless.size} kandidatë, p.sh. ${[...raceless].slice(0, 5).join('; ')}`);
/** The elected candidates among these proposals: one per race, however many proposals they made. */
const candidatesIn = (rows: Policy[]) => new Set(rows.map((p) => `${p.country}|${p.city}|${p.year}|${p.candidate || p.party}`)).size;
export const electedAmong = (rows: Policy[]) => candidatesIn(rows.filter((p) => p.won));
/** What they are out of: the candidates whose result we know. */
export const knownAmong = (rows: Policy[]) => candidatesIn(rows.filter((p) => p.won !== undefined));
const policyById = new Map(policies.map((p) => [p.id, p]));
/** Our policy → the European proposals that support it (`mbeshtet`). */
const support = new Map<string, Policy[]>();
for (const r of all) for (const id of split(r.mbeshtet)) {
  if (!ours.some((x) => x.id === id)) throw new Error(`politikat.csv, rreshti ${r._line}: mbeshtet "${id}" nuk është id e një politike plani27`);
  const p = policyById.get(r.id);
  if (p) support.set(id, [...(support.get(id) ?? []), p]);
}

/**
 * What size of place a bashki is: the EU's Degree of Urbanisation, as INSTAT gave it to every local unit
 * (njesite-urbanizimi.csv), by where most of its people live, with the OECD's line for a metropolitan area on top.
 * A policy says which of them it makes sense in (`madhesia`); that is Plani27's judgement, not checked by an expert.
 */
export const sizes = {
  rural: { label: 'Kryesisht rurale', short: 'kryesisht rurale', range: 'mbi 50% e banorëve në zona rurale' },
  ndermjetem: { label: 'Qytete të ndërmjetme', short: 'qytete të ndërmjetme', range: 'as qytet i dendur, as kryesisht rurale' },
  qytet: { label: 'Qytete', short: 'qytete', range: 'të paktën 50% e banorëve në qytet të dendur' },
  metropol: { label: 'Metropol', short: 'metropol', range: 'qytet me mbi 500 mijë banorë' },
} as const;
export type Size = keyof typeof sizes;
export const sizeKeys = Object.keys(sizes) as Size[];
export const METROPOLITAN = 500000;
export type Shares = Record<'qytet' | 'ndermjetem' | 'rural', number>;
/** Old bashki → how its people are split between the three classes, as parts of 1. */
const unitShares = new Map<string, Shares>();
for (const r of csvRows(unitsCsv, 'njesite-urbanizimi.csv')) {
  if (!['qytet', 'ndermjetem', 'rural'].includes(r.klasa) || !(Number(r.popullsia) >= 0)) throw new Error(`njesite-urbanizimi.csv, rreshti ${r._line}: klasa ose popullsia nuk njihet`);
  const slug = r.njesia.split('/')[0], own = unitShares.get(slug) ?? { qytet: 0, ndermjetem: 0, rural: 0 };
  own[r.klasa as keyof Shares] += Number(r.popullsia);
  unitShares.set(slug, own);
}
const populationOf = (slugs: string[]) => slugs.reduce((sum, s) => sum + censusPopulation2023[s], 0);
/** The same for a bashki of the new map, given the old ones it is made of, each weighing as much as its 2023 census population. */
export const sharesOf = (slugs: string[]): Shares => {
  const out: Shares = { qytet: 0, ndermjetem: 0, rural: 0 }, whole = populationOf(slugs);
  for (const s of slugs) {
    const own = unitShares.get(s);
    if (!own) throw new Error(`njesite-urbanizimi.csv: mungon bashkia "${s}"`);
    const total = own.qytet + own.ndermjetem + own.rural;
    for (const k of Object.keys(out) as (keyof Shares)[]) out[k] += (own[k] / total) * (censusPopulation2023[s] / whole);
  }
  return out;
};
export const sizeOf = (slugs: string[]): Size => {
  const s = sharesOf(slugs);
  if (s.qytet >= 0.5) return populationOf(slugs) >= METROPOLITAN ? 'metropol' : 'qytet';
  return s.rural > 0.5 ? 'rural' : 'ndermjetem';
};
const sizesOf = (r: (typeof all)[number]): Size[] => {
  const own = split(r.madhesia), fail = (what: string): never => { throw new Error(`politikat.csv, rreshti ${r._line} (${r.id}): ${what}`); };
  if (!own.length || own.some((k) => !(k in sizes))) fail(`madhesia "${r.madhesia}" duhet një ose disa nga ${sizeKeys.join(', ')}`);
  if (r.popullsia_min && own.includes('rural') !== Number(r.popullsia_min) < 50000) fail(`madhesia "${r.madhesia}" nuk përputhet me popullsia_min ${r.popullsia_min}`);
  return sizeKeys.filter((k) => own.includes(k));
};
/** Policy of ours or of Europe only → where it applies. */
export const sizesById = new Map(all.filter((r) => r.lloji !== 'evrope').map((r) => [r.id, sizesOf(r)]));

/** Policy of ours → the fewest people it makes sense for (`popullsia_min`); 0: any number. */
export const minPopulationById = new Map(ours.map((r) => [r.id, Number(r.popullsia_min || 0)]));

/** What kind of place a bashki is. One can have several; `brendshme` is a bashki with no coast, industry or border, whatever else it has. */
export const profiles = {
  port: { label: 'Porte dhe bregdet', short: 'bregdetare' },
  lumor: { label: 'Qytete me lumë', short: 'me lumë' },
  'lumor-vogel': { label: 'Qytete me lumë të vogël', short: 'me lumë të vogël' },
  industrial: { label: 'Qytete industriale', short: 'industriale' },
  kufitar: { label: 'Qytete kufitare', short: 'kufitare' },
  malor: { label: 'Qytete malore', short: 'malore' },
  turistik: { label: 'Qytete turistike', short: 'turistike' },
  universitar: { label: 'Qytete universitare', short: 'universitare' },
  brendshme: { label: 'Qytete të brendshme', short: 'të brendshme' },
} as const;
export type Profile = keyof typeof profiles;
export const profileKeys = Object.keys(profiles) as Profile[];
const profileRows = new Map(csvRows(profilesCsv, 'profilet-bashkive.csv').map((r) => {
  const own = split(r.profili) as Profile[];
  if (!own.length || own.some((k) => !(k in profiles) || k === 'brendshme')) throw new Error(`profilet-bashkive.csv, rreshti ${r._line}: profili "${r.profili}" nuk njihet`);
  return [r.slug, own];
}));
/** The profiles of a bashki, given the old bashki it is made of. */
export const profilesOf = (slugs: string[]): Profile[] => {
  const own = profileKeys.filter((k) => slugs.some((s) => profileRows.get(s)?.includes(k)));
  return own.some((k) => ['port', 'industrial', 'kufitar'].includes(k)) ? own : [...own, 'brendshme'];
};
/** Policy → the profiles it matters most to (`profili`); empty: no difference between them. It still applies elsewhere. */
export const profilesById = new Map(all.filter((r) => r.lloji !== 'evrope').map((r) => {
  const own = split(r.profili);
  if (own.some((k) => k !== 'rural' && !(k in profiles))) throw new Error(`politikat.csv, rreshti ${r._line} (${r.id}): profili "${r.profili}" duhet ${profileKeys.join(', ')} ose rural`);
  return [r.id, own.filter((k) => k !== 'rural') as Profile[]];
}));
/** `rural` in the same column is not a kind of city but a size: these matter most where most people live in rural areas. */
export const ruralFirst = new Set(all.filter((r) => split(r.profili).includes('rural')).map((r) => r.id));

/** Policy of ours or of Europe only → the groups it puts first; empty: for everyone alike. Undefined: not judged yet, with no row in grupet.csv. */
export const socialGroupsById = new Map(csvRows(socialCsv, 'grupet.csv').map((r) => {
  for (const k of socialGroupKeys) if (r[k] !== 'po' && r[k] !== 'jo') throw new Error(`grupet.csv, rreshti ${r._line} (${r.id}): ${k} "${r[k] ?? ''}" duhet po ose jo`);
  return [r.id, socialGroupKeys.filter((k) => r[k] === 'po')];
}));
if (socialGroupsById.size !== csvRows(socialCsv, 'grupet.csv').length) throw new Error('grupet.csv: një id përsëritet');
{
  // policies come and go in politikat.csv: a gap here is reported, it does not stop the build
  const listed = new Set(all.filter((r) => r.lloji !== 'evrope').map((r) => r.id));
  const missing = [...listed].filter((id) => !socialGroupsById.has(id)), gone = [...socialGroupsById.keys()].filter((id) => !listed.has(id));
  if (missing.length) console.warn(`grupet.csv: mungojnë ${missing.join(', ')}`);
  if (gone.length) console.warn(`grupet.csv: nuk janë më te politikat.csv ${gone.join(', ')}`);
}

/** A policy candidates in Europe proposed and we do not have: a statement of what would be done, with the proposals that say it (`politika_tjeter`). */
export interface OtherPolicy { id: string; title: string; theme: string; service: PublicService; policies: Policy[] }
const otherRows = all.filter((r) => r.lloji === 'tjeter');
for (const r of all) if (r.politika_tjeter) {
  const fail = (what: string): never => { throw new Error(`politikat.csv, rreshti ${r._line} (${r.id}): ${what}`); };
  if (!otherRows.some((x) => x.id === r.politika_tjeter)) fail(`politika_tjeter "${r.politika_tjeter}" nuk është id e një rreshti tjeter`);
  if (r.mbeshtet) fail('ka edhe mbeshtet edhe politika_tjeter: mbaj vetëm njërën');
}
export const otherPolicies: OtherPolicy[] = otherRows.map((r) => {
  const fail = (what: string): never => { throw new Error(`politikat.csv, rreshti ${r._line} (${r.id}): ${what}`); };
  if (!(r.tema in themes)) fail(`tema "${r.tema}" duhet ${Object.keys(themes).join(', ')}`);
  const own = all.filter((x) => x.politika_tjeter === r.id).flatMap((x) => policyById.get(x.id) ?? []);
  if (!own.length) fail('asnjë propozim evropian nuk e përmend te politika_tjeter');
  return { id: r.id, title: r.titulli, theme: r.tema, service: publicServices.find((s) => s.id === r.kompetenca) ?? fail(`kompetenca "${r.kompetenca}" mungon te kompetencat.csv`), policies: own };
});

/** Lists are counted, not rows: a party that says the same thing five times in one race counts once. */
const listsOf = (rows: Policy[], d: Direction) => new Set(rows.filter((p) => p.camps.includes(d)).map((p) => `${p.city}|${p.year}|${p.party}`)).size;
/** How many lists of each direction speak about a service, for or against it. */
export const listsOn = (s: PublicService) => {
  const rows = policies.filter((p) => p.services.includes(s));
  return Object.fromEntries(directionKeys.map((d) => [d, listsOf(rows, d)])) as Record<Direction, number>;
};
export const listTotals = Object.fromEntries(directionKeys.map((d) => [d, listsOf(policies, d)])) as Record<Direction, number>;

/** What a measure changes in its service: whether people can reach it, how good it is, what it costs them, or who decides and answers for it. */
export const effects = { akses: 'Aksesi', cilesi: 'Cilësia', cmim: 'Çmimi', qeverisje: 'Qeverisja' } as const;
export type Effect = keyof typeof effects;
/** The size classes of SMP 2024 (klasifikimi-2024.csv): the smallest municipality a measure makes sense in. */
export const minPopulations = [0, 10000, 50000];

/**
 * Where an indicator should be by the end of the mandate. `gjysma:N`: half the distance to N, the site's own long-term goal, and
 * with `gjysma:N:M` at least M, what the law asks for;
 * `max:N`: at most N; `min:N`: N; `q3`: the best quarter of municipalities of similar size (`q1` when less is better); `rritet`: more than today, by an amount an
 * expert has yet to set. A municipality already there keeps its level.
 */
const targetRule = /^(gjysma:\d+(:\d+(\.\d+)?)?|max:\d+|min:\d+|q1|q3|rritet)$/;
const indicatorIds = new Set([
  ...csvRows(smpCsv, 'smp-2024.csv').map((r) => `smp:${r.tregues}`),
  ...csvRows(variablesCsv, 'variables.csv').map((r) => r.id),
]);

export interface Measure {
  id: string; theme: string; title: string; body: string; group: GroupKey; service: PublicService;
  /** Other services it acts on in the same way. */
  otherServices: PublicService[]; effects: Effect[];
  /** Plani27's estimate, in the catalogue's bands; not checked by an expert, and left out where there is none. */
  cost?: CostBand; minPopulation: number;
  /** Indicators we already have that the measure moves directly, each with its target; empty for most. */
  indicators: { id: string; target: string }[];
  /** What the municipality counts and publishes every year. */
  metric: string;
  /** Where something similar is done already (`burimi`, "label | url" pairs separated by `;`); empty for most. */
  examples: { label: string; url: string }[];
  flamingo: FlamingoKey[]; frameworks: FrameworkKey[];
  /** Its own id when the row is also scored per city (pikezohet), i.e. a point of the standard catalogue. */
  recommendation?: string;
  /** A measure it cannot stand next to in one programme. */
  excludes?: string;
  policies: Policy[];
  /** Lists of each direction that proposed it, and their share (%) of all lists of that direction. */
  lists: Record<Direction, number>; share: Record<Direction, number>;
  /** Proposed by at least MIN lists of every direction. */
  common: boolean;
}
const MIN = 3, LIFT = 1.3;

/** The gates every policy of ours must pass, whatever else is filled in. */
const basics = (r: (typeof all)[number]) => {
  const fail = (what: string): never => { throw new Error(`politikat.csv, rreshti ${r._line} (${r.id}): ${what}`); };
  if (!groupKeys.includes(r.baza as GroupKey)) fail(`baza "${r.baza}" duhet ${groupKeys.join(', ')}`);
  const flamingo = split(r.parimet) as FlamingoKey[], frameworks = split(r.kornizat) as FrameworkKey[];
  if (!flamingo.length || flamingo.some((k) => !flamingoKeys.includes(k))) fail(`parimet "${r.parimet}": duhet të paktën një parim Flamingo i njohur`);
  if (!frameworks.length || frameworks.some((k) => !frameworkKeys.includes(k))) fail(`kornizat "${r.kornizat}": duhet të paktën një kornizë evropiane e njohur`);
  return { fail, group: r.baza as GroupKey, flamingo, frameworks };
};

/** A new policy with only the basics filled in: neither scored per city nor tagged as a measure yet. */
export interface Idea { id: string; theme: string; title: string; body: string; group: GroupKey; flamingo: FlamingoKey[]; frameworks: FrameworkKey[] }
const tagged = (r: (typeof all)[number]) => !!r.ndikimi || !!support.get(r.id)?.length;
export const ideas: Idea[] = ours.filter((r) => r.pikezohet !== 'po' && !tagged(r)).map((r) => {
  const { fail, ...b } = basics(r);
  if (!(r.tema in themes)) fail(`tema "${r.tema}" duhet ${Object.keys(themes).join(', ')}`);
  return { id: r.id, theme: r.tema, title: r.titulli, body: r.pershkrimi, ...b };
});

const rows = ours.filter(tagged);
export const measures: Measure[] = rows.map((r) => {
  const { fail, group, flamingo, frameworks } = basics(r);
  if (!(r.tema in themes)) fail(`tema "${r.tema}" nuk njihet`);
  if (r.perjashton && rows.find((x) => x.id === r.perjashton)?.perjashton !== r.id) fail(`perjashton "${r.perjashton}" duhet shënuar te të dyja masat`);
  if (r.grupi && !ours.some((x) => x !== r && x.grupi === r.grupi)) fail(`grupi "${r.grupi}" ka vetëm një politikë`);
  const does = split(r.ndikimi) as Effect[];
  if (!does.length || does.some((k) => !(k in effects))) fail(`ndikimi "${r.ndikimi}" duhet ${Object.keys(effects).join(', ')}`);
  if (r.kosto && !(r.kosto in costLabels)) fail(`kosto "${r.kosto}" duhet bosh ose ${Object.keys(costLabels).join(', ')}`);
  if (!r.popullsia_min || !minPopulations.includes(Number(r.popullsia_min))) fail(`popullsia_min "${r.popullsia_min}" duhet ${minPopulations.join(', ')}`);
  const ids = split(r.treguesi), targets = split(r.synimi);
  if (ids.length !== targets.length) fail('treguesi dhe synimi duhet të kenë të njëjtin numër vlerash');
  for (const id of ids) if (!indicatorIds.has(id)) fail(`treguesi "${id}" nuk njihet`);
  for (const t of targets) if (!targetRule.test(t)) fail(`synimi "${t}" nuk njihet`);
  if (!r.matja) fail('mungon matja');
  const serviceOf = (id: string) => publicServices.find((s) => s.id === id) ?? fail(`kompetenca "${id}" mungon te kompetencat.csv`);
  const evidence = support.get(r.id) ?? [];
  const examples = split(r.burimi).map((x) => {
    const [label, url] = x.split(' | ');
    return label && /^https?:\/\//.test(url ?? '') ? { label, url } : fail(`burimi "${x}" duhet "emri | https://…"`);
  });
  const lists = Object.fromEntries(directionKeys.map((d) => [d, listsOf(evidence, d)])) as Record<Direction, number>;
  return {
    id: r.id, theme: r.tema, title: r.titulli, body: r.pershkrimi, group, flamingo, frameworks,
    service: serviceOf(r.kompetenca), otherServices: split(r.kompetenca_tjera).map(serviceOf),
    effects: does, cost: r.kosto ? Number(r.kosto) as CostBand : undefined, minPopulation: Number(r.popullsia_min),
    indicators: ids.map((id, i) => ({ id, target: targets[i] })), metric: r.matja, examples,
    recommendation: r.pikezohet === 'po' ? r.id : undefined, excludes: r.perjashton || undefined, policies: evidence, lists,
    share: Object.fromEntries(directionKeys.map((d) => [d, (100 * lists[d]) / listTotals[d]])) as Record<Direction, number>,
    common: directionKeys.every((d) => lists[d] >= MIN),
  };
});

/** How much more often this direction proposes it than the four do on average; 1 = the same. */
export const lift = (m: Measure, d: Direction) => m.share[d] / (directionKeys.reduce((s, k) => s + m.share[k], 0) / directionKeys.length);
/** It marks this direction: enough lists, and clearly more often than the others. */
export const marks = (m: Measure, d: Direction) => !m.common && m.lists[d] >= MIN && lift(m, d) >= LIFT;

/** The lists on no side: independents, local lists and parties without a clear side. They are not a direction of the programme. */
const unaligned = (rows: Policy[]) => new Set(rows.filter((p) => !p.camps.length).map((p) => `${p.city}|${p.year}|${p.party}`)).size;
const unalignedTotal = unaligned(policies);
/** The share (%) of all their lists that made these proposals. */
export const unalignedShare = (rows: Policy[]) => (100 * unaligned(rows)) / unalignedTotal;
/** The same test for them: enough lists, and clearly more often than the four directions do on average. */
export const marksUnaligned = (m: Measure) => {
  const mean = directionKeys.reduce((s, k) => s + m.share[k], 0) / directionKeys.length;
  return unaligned(m.policies) >= MIN && unalignedShare(m.policies) >= LIFT * mean;
};
