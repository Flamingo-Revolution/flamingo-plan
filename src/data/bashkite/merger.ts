/**
 * The territorial reform voted by the Assembly on 9 October 2026: 61 bashki become 46. Fifteen bashki join a
 * neighbour in the same qark; the change is expected to apply from the 2027 local elections.
 *
 * All data on the site is still computed on the 61 old boundaries. A merged bashki is the union of the old ones
 * (the administrative units move whole), so its figures can be added up from theirs: see methodology #bashkimi.
 */
import { cities, plusCities, type City } from './cities.ts';

export { reform, mergedInto, plusSlug, isPlus, partsOf } from './reform.ts';
import { mergedInto, plusSlug } from './reform.ts';

const bySlug = (slug: string) => cities.find((c) => c.slug === slug)!;

export type Merger =
  | { role: 'absorbed'; into: City; partners: City[] }
  | { role: 'receiving'; from: City[] };

/** How the reform touches this bashki, or undefined when it stays as it is. */
export function mergerOf(slug: string): Merger | undefined {
  const into = mergedInto[slug];
  if (into) return { role: 'absorbed', into: bySlug(into), partners: absorbedBy(into).filter((c) => c.slug !== slug) };
  const from = absorbedBy(slug);
  return from.length ? { role: 'receiving', from } : undefined;
}

export const absorbedBy = (slug: string) => Object.keys(mergedInto).filter((s) => mergedInto[s] === slug).map(bySlug);

/** The receiving bashki, one per new bashki that the reform creates by merging. */
export const receivers = [...new Set(Object.values(mergedInto))].map(bySlug);

/** The merged ("Plus") bashki that a receiving bashki becomes. */
export const plusOf = (receiver: string) => plusCities.find((c) => c.slug === plusSlug(receiver));

/** "A", "A dhe B", "A, B dhe C". */
export const listSq = (names: string[]) => names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} dhe ${names.at(-1)}`;
