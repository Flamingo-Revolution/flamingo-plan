/**
 * The facts of a city for the materials (CityFacts in kit.ts), from the site's data. Build time only: the browser gets
 * them as JSON on the editor, /fushata/materiale/.
 */
import { pillars, type PillarKey } from '../data/pillars.ts';
import { byWeakness, cityData } from '../data/cities.ts';
import { programTiers, scoreCity } from '../data/recommendations.ts';
import { editorialOf } from '../editorial/index.ts';
import { siteUrl, type CityFacts } from './kit.ts';

const cache = new Map<string, CityFacts>();
export function factsOf(slug: string): CityFacts {
  if (cache.has(slug)) return cache.get(slug)!;
  const { city } = cityData(slug);
  const share = (k: PillarKey) => (city.floorKm2 ? Math.round((100 * city.floorWithout[k]) / city.floorKm2) : 0);
  const lacks = byWeakness(city.access).filter((k) => city.access[k] < 85 && share(k) > 0).slice(0, 3)
    .map((k) => ({ value: `${share(k)}%`, text: `e sipërfaqes së banimit nuk ka ${pillars[k].label.toLowerCase()} brenda ${pillars[k].minutes} minutash në këmbë` }));
  const local = (editorialOf(slug).local ?? []).filter((p) => p.status !== 'draft').map((p) => p.title);
  const must = programTiers(scoreCity(city)).must.map((t) => t.rec.title);
  const facts: CityFacts = {
    slug, name: city.name, index: Math.round(city.index), rank: city.rank, rankOf: city.rankOf ?? 61,
    lacks, proposals: [...local, ...must].slice(0, 3), url: siteUrl(`${slug}/`), reportUrl: siteUrl(`${slug}/raporto/`),
  };
  cache.set(slug, facts);
  return facts;
}
