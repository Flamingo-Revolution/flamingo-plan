/**
 * How steady the programmes are: data/generated/sensitivity/, written by `npm run sensitivity` (what is tested, and how, is at the top of
 * scripts/local_elections/sensitivity.py). For /metodologjia/qendrueshmeria/ and the fold Qëndrueshmëria of each policy on /<city>/ (PolicySteadiness.astro). It is not part of the build, so a bashki whose programme has
 * changed since is not shown as tested: `current` is false. Here the ids only get their names.
 */
import testsCsv from '../../../data/generated/sensitivity/tests.csv?raw';
import citiesCsv from '../../../data/generated/sensitivity/cities.csv?raw';
import policiesCsv from '../../../data/generated/sensitivity/policies.csv?raw';
import needsCsv from '../../../data/generated/adapt/needs.csv?raw';
import summaryJson from '../../../data/generated/sensitivity/summary.json';
import { newMapCities } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import { programmeOf } from './pershtatja.ts';
import { policyRows, sources } from './rregullat.ts';

export const summary = { ...summaryJson, stopped: summaryJson.stopped as { places: Record<string, number>; draws: number; of: number } };
export const kinds = {
  rendi: { label: 'Renditja kur dy politika janë baras', say: 'sot e vendos alfabeti' },
  vendimet: { label: 'Vendimet tona', say: 'pragjet, vendet dhe pikët e raporteve, pak më lart ose më poshtë' },
  shifrat: { label: 'Gabime në shifra', say: 'një gabim i rastit prej një të pestës së ndryshimit të zakonshëm mes bashkive' },
  kufijte: { label: 'Kufijtë e nevojave', say: 'ku nis dhe ku plotësohet çdo nevojë, deri në një të pestën më lart ose më poshtë' },
  'te-gjitha': { label: 'Të gjitha bashkë', say: 'të katërta njëherësh' },
} as const;
export type Kind = keyof typeof kinds;

/** The settings of the method, in words. */
const settings: Record<string, string> = {
  TOP: 'Sa bashki më të mira japin synimin', PROFILE: 'Pikët më të shumta të profilit', ANY_KIND: 'Pikët e një politike që vlen për çdo lloj bashkie', PER_CASE: 'Pikët e një rasti të dokumentuar',
  NATIONAL: 'Sa vlen një raport për gjithë vendin', AT_FULL: 'Sa pikë merr një nevojë kur plotësohet', HOLDS: 'Sa duhet të plotësohen kushtet e një politike',
  ON_MAP: 'Sa peshon një nevojë që e tregon vetëm harta', LESS: 'Sa peshojnë nevojat me të dhëna të dobëta', STRONG: 'Kur quhet e fortë një nevojë',
  NONE: 'Kur quhet se nuk ka nevojë', AGREE: 'Kur quhet se burimet nuk pajtohen', FURTHEST: 'Sa llogaritet kalimi i kufirit',
};
const fail = (what: string): never => { throw new Error(`data/generated/sensitivity: ${what}. Ekzekuto: npm run sensitivity`); };
const comma = (s: string) => s.replace('.', ',');

export interface Test { name: string; change: string; cities: number; kept: number }
export const groups = { vendim: 'Vendimet tona', kufi: 'Kufijtë e nevojave', burim: 'Burimet', raporte: 'Raportet' } as const;
export const tests: (Test & { group: keyof typeof groups })[] = csvRows(testsCsv, 'sensitivity/tests.csv').filter((r) => r.mbetet).map((r) => ({
  group: r.lloji as keyof typeof groups, cities: Number(r.bashki), kept: Number(r.mbetet),
  name: r.lloji === 'vendim' ? settings[r.id] ?? fail(`vendimi "${r.id}" nuk ka emër te qendrueshmeria.ts`) : r.lloji === 'burim' ? sources[r.id] ?? fail(`burimi "${r.id}" nuk ka emër`) : r.emri,
  change: r.lloji === 'vendim' ? `${comma(r.nga)} → ${comma(r.ne)}` : r.lloji === 'kufi' ? (r.ana === 'larte' ? 'nevoja nis më vonë' : 'nevoja nis më herët') : r.lloji === 'burim' ? 'pa këtë burim' : '',
})).sort((a, b) => a.kept - b.kept);

const titles = new Map(policyRows.map((p) => [p.id, p.title]));
export interface Tested { id: string; title: string; kept: number }
const rows = csvRows(policiesCsv, 'sensitivity/policies.csv');
const cityRows = new Map(csvRows(citiesCsv, 'sensitivity/cities.csv').map((r) => [r.place, r]));
export const cities = newMapCities.map((city) => {
  const mine = rows.filter((r) => r.place === city.slug && titles.has(r.policy));
  const list = (slot: string): Tested[] => mine.filter((r) => r.slot === slot).map((r) => ({ id: r.policy, title: titles.get(r.policy)!, kept: Number(r['te-gjitha']) })).sort((a, b) => b.kept - a.kept);
  const program = list('program'), now = new Set(programmeOf(city.slug)!.policies.map((p) => p.id));
  const row = cityRows.get(city.slug) ?? fail(`mungon "${city.slug}"`);
  return { city, kept: Number(row['te-gjitha']), program, waiting: list('jashte'), current: program.length === now.size && program.every((p) => now.has(p.id)) };
}).sort((a, b) => a.city.name.localeCompare(b.city.name, 'sq'));
const stale = cities.filter((c) => !c.current);
if (stale.length) console.warn(`[qendrueshmeria] programi ka ndryshuar pas provës: ${stale.map((c) => c.city.slug).join(', ')}. Ekzekuto: npm run sensitivity`);

/** Where the shaky ones come from: the mean share kept by the policies whose first need is of a kind. From needs.csv of the same programmes. */
const needOf = new Map(csvRows(needsCsv, 'adapt/needs.csv').map((r) => [`${r.place} ${r.need}`, r]));
const inside = rows.filter((r) => r.slot === 'program');
const mean = (keep: (need: Record<string, string> | undefined, r: Record<string, string>) => boolean) => {
  const of = inside.filter((r) => keep(needOf.get(`${r.place} ${r.need}`), r)).map((r) => Number(r['te-gjitha']));
  return of.length ? of.reduce((a, b) => a + b, 0) / of.length : 0;
};
export const found = {
  mapped: mean((n) => !!n?.osm), measured: mean((n) => !!n && !n.osm),
  /** Policies that some order of the level ones leaves out. */ byAlphabet: inside.filter((r) => Number(r.rendi) < 1).length,
};

/** In words, by how often the policy stays: the same three on the method page and on the page of the city. */
export const stateOf = (kept: number) => (kept >= summary.steady ? { key: 'po', label: 'E qëndrueshme' } : kept < summary.shaky ? { key: 'jo', label: 'E lëkundshme' } : { key: 'mes', label: 'Në mes' });
const single = (Object.keys(kinds) as Kind[]).filter((k) => k !== 'te-gjitha');
const currentIn = new Set(cities.filter((c) => c.current).map((c) => c.city.slug));
const rowOf = new Map(inside.map((r) => [`${r.place} ${r.policy}`, r]));
/** How steady a policy of the programme is, and what alone moves it most, if anything does. None when the programme has changed since the test. */
export const steadinessOf = (slug: string, id: string) => {
  const r = currentIn.has(slug) ? rowOf.get(`${slug} ${id}`) : undefined;
  if (!r) return undefined;
  const kept = Number(r['te-gjitha']), most = single.reduce((a, b) => (Number(r[b]) < Number(r[a]) ? b : a));
  return { kept, ...stateOf(kept), mover: Number(r[most]) < 1 ? most : undefined };
};
