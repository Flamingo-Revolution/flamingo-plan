/**
 * Counts over the programmes of all bashki of the new map (programmes.json, with the standard weights), for the statistics under the list of
 * /politikat/: how often each policy is suggested, how the groups (`grupi` in politikat.csv) turn out, and which policies much alike stand
 * in one programme without being a group. Counts only; nothing is chosen here.
 */
import policiesCsv from '../../../data/politikat.csv?raw';
import { newMapCities } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import { programmeOf } from './pershtatja.ts';
import { needs } from './rregullat.ts';

const rows = csvRows(policiesCsv, 'politikat.csv').filter((r) => r.lloji === 'plani27');
const rowOf = new Map(rows.map((r) => [r.id, r]));
const programmes = newMapCities.map((c) => ({ name: c.name, ...programmeOf(c.slug)! }));
const core = new Set(programmes.flatMap((p) => p.core.map((x) => x.id)));
const byName = (a: string, b: string) => a.localeCompare(b, 'sq');
export const bashkiCount = programmes.length;
export const coreCount = core.size;

export interface Usage { id: string; title: string; total: number; special: number; kind: number; shared: number; /** As the +1 of another. */ second: number }
/** Every policy but the core, those suggested in most bashki first; also those suggested nowhere. */
export const usage: Usage[] = rows.filter((r) => !core.has(r.id)).map((r) => {
  const own = programmes.flatMap((p) => p.policies.filter((x) => x.id === r.id)), n = (...why: string[]) => own.filter((x) => why.includes(x.why)).length;
  return { id: r.id, title: r.titulli, total: own.length, special: n('e-vecante', 'dokument'), kind: n('lloji'), shared: n('e-perbashket'), second: own.filter((x) => x.with).length };
}).sort((a, b) => b.total - a.total || byName(a.title, b.title));

export interface Group { titles: string[]; either: number; together: string[]; /** How often one joined another. */ joined: number }
export const groups: Group[] = [...new Set(rows.map((r) => r.grupi).filter(Boolean))].map((g) => {
  const ids = rows.filter((r) => r.grupi === g).map((r) => r.id);
  const here = programmes.map((p) => ({ name: p.name, ids: ids.filter((id) => p.policies.some((x) => x.id === id)) })).filter((x) => x.ids.length);
  return {
    titles: ids.map((id) => rowOf.get(id)!.titulli), either: here.length, together: here.filter((x) => x.ids.length > 1).map((x) => x.name),
    joined: here.reduce((n, x) => n + x.ids.length - 1, 0),
  };
}).sort((a, b) => b.together.length - a.together.length || b.either - a.either);

/** Policies for the same service, or for the same need, that some programme has as two separate ones. */
export interface Alike { titles: [string, string]; why: string; bashki: string[] }
const needsOf = (id: string) => needs.filter((n) => n.policies.some((p) => p.id === id)).map((n) => n.name);
const pairs = new Map<string, Alike>();
for (const p of programmes) for (const [i, a] of p.policies.entries()) for (const b of p.policies.slice(i + 1)) {
  const [x, y] = [a.id, b.id].sort().map((id) => rowOf.get(id)!);
  if (x.grupi && x.grupi === y.grupi) continue;
  const need = needsOf(x.id).filter((n) => needsOf(y.id).includes(n));
  const why = [x.kompetenca && x.kompetenca === y.kompetenca && 'i njëjti shërbim', need.length && `e njëjta nevojë: ${need.join(', ')}`].filter(Boolean).join('; ');
  if (!why) continue;
  const key = `${x.id} ${y.id}`, known = pairs.get(key) ?? { titles: [x.titulli, y.titulli], why, bashki: [] };
  known.bashki.push(p.name);
  pairs.set(key, known);
}
export const alike = [...pairs.values()].sort((a, b) => b.bashki.length - a.bashki.length || byName(a.titles[0], b.titles[0]));
