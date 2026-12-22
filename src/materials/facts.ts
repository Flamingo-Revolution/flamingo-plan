/**
 * The facts of a city for the materials (CityFacts in kit.ts). What it lacks and the three proposals (its local points
 * first, then the musts of its programme) come from the Python analysis (scripts/local_elections/campaign.py,
 * `npm run analysis`, data/generated/analysis/facts.json); name, index and rank from the city's data. Build time only:
 * the browser gets them as JSON on the editor, /fushata/materiale/.
 */
import facts from '../../data/generated/analysis/facts.json' with { type: 'json' };
import { cityData } from '../data/cities.ts';
import { siteUrl, type CityFacts } from './kit.ts';

const computed = facts as Record<string, Pick<CityFacts, 'lacks' | 'proposals'>>;

export function factsOf(slug: string): CityFacts {
  const { city } = cityData(slug);
  const f = computed[slug];
  if (!f) throw new Error(`No material facts for ${slug}: run npm run analysis`);
  return {
    slug, name: city.name, index: Math.round(city.index), rank: city.rank, rankOf: city.rankOf ?? 61,
    lacks: f.lacks, proposals: f.proposals, url: siteUrl(`${slug}/`), reportUrl: siteUrl(`${slug}/raporto/`),
  };
}
