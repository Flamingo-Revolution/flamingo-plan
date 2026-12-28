/**
 * The data still needed to judge the policies in each bashki: data/sources/te-dhenat-qe-duhen/te-dhenat.csv (see its README). How many
 * bashki have a figure today is counted from the indicators in `tani`. For /te-dhenat-qe-duhen/. A policy without data that has no row stops the build.
 */
import neededCsv from '../../../data/sources/te-dhenat-qe-duhen/te-dhenat.csv?raw';
import { csvRows } from '../csv.ts';
import { themes } from './politikat.ts';
import { bashkite, figures, groupsOf, needs, otherRules, policyRows, profileBadges } from './rregullat.ts';

/** How to get it, the easiest first. */
export const ways: Record<string, { label: string; say: string }> = {
  botuar: { label: 'E botuar', say: 'Shifra sipas bashkisë, ose harta, është botuar. Duhet vetëm nxjerrë.' },
  zone: { label: 'Vetëm për zona më të mëdha', say: 'Botohet për qarkun ose për shoqërinë e ujit. Ndarja sipas bashkisë duhet kërkuar.' },
  kerkese: { label: 'Me kërkesë', say: 'Duhet ta ketë një institucion, prandaj i kërkohet atij.' },
  terren: { label: 'Matet në terren', say: 'Dikush duhet ta numërojë ose ta kontrollojë.' },
};
export type State = 'mungon' | 'pjesshme' | 'harta';
export interface Needed { id: string; name: string; theme: string; way: string; who: string[]; step: string; url: string; policies: { id: string; title: string }[]; state: State; /** The bashki that have no figure, of those its policies are for. */ without: string[] }

const list = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);
const titles = new Map(policyRows.map((p) => [p.id, p.title])), needOf = new Map(needs.map((n) => [n.id, n]));
const fromMap = new Set(groupsOf((i) => i.source === 'OpenStreetMap').flatMap((g) => g.rows).map((i) => i.id));
/** Whether a policy is for a bashki: one with a `lloji` rule is for those kinds only. */
const kindsOf = new Map(otherRules.filter((r) => r.role === 'lloji').map((r) => [r.id, r.kinds!]));
const labelOf = new Map(profileBadges.map((x) => [x.key as string, x.label]));
const isFor = (policy: string, profile: string[]) => !kindsOf.has(policy) || profile.some((k) => kindsOf.get(policy)!.includes(labelOf.get(k)!));
const usedNeeds = new Set<string>();
export const needed: Needed[] = csvRows(neededCsv, 'te-dhenat.csv').map((r) => {
  const fail = (what: string): never => { throw new Error(`te-dhenat-qe-duhen/te-dhenat.csv, rreshti ${r._line}: ${what}`); };
  if (!(r.tema in themes)) fail(`tema "${r.tema}" nuk njihet`);
  if (!ways[r.si]) fail(`si "${r.si}" nuk njihet`);
  const opened = list(r.nevojat).flatMap((id) => { usedNeeds.add(id); return (needOf.get(id) ?? fail(`nevoja "${id}" nuk njihet`)).policies.map((p) => p.id); });
  const ids = [...new Set([...list(r.politikat), ...opened])], now = list(r.tani);
  if (!ids.length) fail('pa asnjë politikë');
  for (const id of now) if (!figures.has(id)) fail(`treguesi "${id}" nuk ka shifra`);
  return {
    id: r.id, name: r.e_dhena, theme: r.tema, way: r.si, who: list(r.kush), step: r.hapi, url: r.url,
    policies: ids.map((id) => ({ id, title: titles.get(id) ?? fail(`politika "${id}" nuk njihet`) })),
    state: !now.length ? 'mungon' : now.every((id) => fromMap.has(id)) ? 'harta' : 'pjesshme',
    without: bashkite.filter(({ city, profile }) => ids.some((id) => isFor(id, profile)) && !now.some((id) => figures.get(id)!.has(city.slug))).map(({ city }) => city.slug),
  };
});

/** Policies no figure can open today: marked so in rules.csv, or every need of theirs is without one. */
const blind = new Set(needs.filter((n) => !n.figures.length).map((n) => n.id));
export const waiting = policyRows.filter((p) => !p.measured && !p.choice);
const covered = new Set(needed.flatMap((n) => n.policies.map((p) => p.id)));
const forgotten = [...waiting.filter((p) => !covered.has(p.id)).map((p) => p.id), ...[...blind].filter((id) => !usedNeeds.has(id))];
if (forgotten.length) throw new Error(`te-dhenat-qe-duhen/te-dhenat.csv: pa rresht për ${forgotten.join(', ')}`);
