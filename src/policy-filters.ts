/**
 * The filters of the landing page, one choice for the map (SuggestedMap.astro) and the table (PolicyTable.astro): each has the same bar (PolicyFilters.astro),
 * and what is chosen in one holds in the other. The map gives the policies (`usePolicies`), again when the visitor's weights change them.
 */
export const FILTERS = ['tema', 'grupi', 'ndikimi', 'politika'] as const;
export type Filter = (typeof FILTERS)[number];
/** What a filter looks at in a policy. */
export interface Facts { theme: string; groups: string[]; effects: string[] }
export interface FilterData {
  policies: Record<string, Facts & { title: string; n: number }>;
  cities: Record<string, { policies: { id: string; parts: { id: string }[] }[] }>;
  themes: Record<string, string>; groups: [string, string][]; effects: Record<string, string>;
}
/** What is chosen; nothing chosen in a filter is everything. Several choices in one widen it, the filters narrow each other. */
export const picked: Record<Filter, Set<string>> = { tema: new Set(), grupi: new Set(), ndikimi: new Set(), politika: new Set() };
let bashkia = '', data: FilterData | undefined;
export const city = () => bashkia;
export const filtered = () => FILTERS.some((n) => picked[n].size);

const passes: Record<Filter, (id: string, p: Facts) => boolean> = {
  tema: (_, p) => !picked.tema.size || picked.tema.has(p.theme),
  grupi: (_, p) => !picked.grupi.size || p.groups.some((g) => picked.grupi.has(g)),
  ndikimi: (_, p) => !picked.ndikimi.size || p.effects.some((e) => picked.ndikimi.has(e)),
  politika: (id) => !picked.politika.size || picked.politika.has(id),
};
/** Whether a policy suits the choice; `without` leaves some filters out, to count what their options would give. */
export const suits = (id: string, p: Facts, without: Filter[] = []) => FILTERS.every((n) => without.includes(n) || passes[n](id, p));

const nameOf = (n: Filter, key: string) => (n === 'tema' ? data!.themes[key] : n === 'grupi' ? data!.groups.find(([k]) => k === key)![1] : n === 'ndikimi' ? data!.effects[key] : data!.policies[key].title);
/** The choices of a filter in words: the name of one, the number of several. */
export const said = (n: Filter) => (picked[n].size > 1 ? `${picked[n].size} ${{ tema: 'tema', grupi: 'grupe', ndikimi: 'ndikime', politika: 'politika' }[n]}` : [...picked[n]].map((k) => nameOf(n, k)).join(''));

export interface Option { key: string; name: string; /** Bashki where it is suggested, or places in the chosen bashki. */ count: number; on: boolean }
/** The options of a filter that are suggested somewhere under the other filters, by heading; a chosen one stays, so it can be taken away. */
export const options = (n: Filter): { heading: string; list: Option[] }[] => {
  if (!data) return [];
  const { policies, cities, themes } = data;
  // The first three do not follow the policy, which follows them.
  const without: Filter[] = [n, 'politika'];
  const ids = Object.keys(policies).filter((id) => suits(id, policies[id], without));
  const has = (key: string, id: string) => (n === 'tema' ? policies[id].theme === key : n === 'grupi' ? policies[id].groups.includes(key) : n === 'ndikimi' ? policies[id].effects.includes(key) : id === key);
  const make = (keys: string[]) => keys.flatMap((key): Option[] => {
    const match = new Set(ids.filter((id) => has(key, id))), on = picked[n].has(key);
    if (!match.size && !on) return [];
    const places = (c: FilterData['cities'][string]) => c.policies.filter((p) => [p, ...p.parts].some((x) => match.has(x.id))).length;
    return [{ key, name: nameOf(n, key), on, count: bashkia ? places(cities[bashkia]) : Object.values(cities).filter(places).length }];
  });
  if (n !== 'politika') return [{ heading: '', list: make(n === 'tema' ? Object.keys(themes) : n === 'grupi' ? data.groups.map(([k]) => k) : Object.keys(data.effects)) }];
  const sorted = [...ids].sort((x, y) => policies[y].n - policies[x].n || policies[x].title.localeCompare(policies[y].title, 'sq'));
  return Object.entries(themes).map(([key, heading]) => ({ heading, list: make(sorted.filter((id) => policies[id].theme === key)) })).filter((g) => g.list.length);
};

type Listener = (from?: string) => void;
const listeners: Listener[] = [];
/** Called after every change; `from` is where it was made: `harta`, `tabela`, or nothing when the policies themselves changed. */
export const onFilters = (f: Listener) => { listeners.push(f); if (data) f(); };
const changed = (from?: string) => {
  if (!data) return;
  // A policy that the other filters leave out, or that is no longer suggested, is not kept as a hidden choice.
  for (const id of picked.politika) if (!data.policies[id] || !suits(id, data.policies[id], ['politika'])) picked.politika.delete(id);
  for (const f of listeners) f(from);
};
export const usePolicies = (next: FilterData) => { data = next; changed(); };
export const pickCity = (slug: string, from: string) => { bashkia = slug; changed(from); };
export const pick = (n: Filter, key: string, on: boolean, from: string) => { if (on) picked[n].add(key); else picked[n].delete(key); changed(from); };
export const clearAll = (from: string) => { bashkia = ''; for (const n of FILTERS) picked[n].clear(); changed(from); };
/**
 * Does something and keeps an element where it was on the screen: on narrow screens the card of the map opens and closes above the table.
 * Two frames later, since most browsers have by then done it themselves.
 */
export const inPlace = (el: Element, act: () => void) => {
  const top = el.getBoundingClientRect().top;
  act();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const moved = el.getBoundingClientRect().top - top;
    if (Math.abs(moved) > 1) scrollBy({ top: moved, behavior: 'instant' });
  }));
};
