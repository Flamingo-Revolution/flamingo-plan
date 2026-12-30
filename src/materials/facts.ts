/**
 * The facts of a city for the materials (CityFacts in kit.ts): its worst problems in figures, each with the policy that
 * answers it, and the policies of its programme, the same as on /<city>/. Written by scripts/local_elections/materials.py
 * (`npm run analysis`, data/generated/adapt/materials.json); the sentences are in countries/albania/phrases.csv. Build
 * time only: the browser gets them as JSON on the editor, /fushata/materiale/.
 */
import computed from '../../data/generated/adapt/materials.json' with { type: 'json' };
import { cityData } from '../data/bashkite/cities.ts';
import { siteUrl, type CityFacts } from './kit.ts';

export function factsOf(slug: string): CityFacts {
  const f = (computed as Record<string, Omit<CityFacts, 'slug' | 'name' | 'url' | 'reportUrl'> & { problems: unknown }>)[slug];
  if (!f) throw new Error(`No material facts for ${slug}: run npm run analysis`);
  const { problems: _, ...said } = f; // only for the menu Politikat (politikat.ts)
  return { slug, name: cityData(slug).city.name, ...said, url: siteUrl(`${slug}/`), reportUrl: siteUrl(`raporto/?bashkia=${slug}`) };
}
