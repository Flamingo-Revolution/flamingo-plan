/**
 * What the landing map needs to choose the policies again with the visitor's weights (/cilesimet/): the points of every policy that a
 * bashki may have. Fetched only when the weights are not the standard ones. The core, which is the same everywhere
 * and never chosen, is apart: only its points change. Left out is what is only for another kind or size of bashki.
 */
import { newMapCities } from '../../data/bashkite/cities.ts';
import { policyCard, programmeOf, scoresOf, whyHere } from '../../data/politikat/pershtatja.ts';
import { choose, standard, type Points } from '../../scoring.ts';

export interface Row { id: string; points: Points; /** Why it suits the bashki, as in the programme. */ why?: ReturnType<typeof whyHere> }
export interface Scoring { policies: Record<string, ReturnType<typeof policyCard>>; cities: Record<string, Row[]>; core: Record<string, Pick<Row, 'id' | 'points'>[]> }
export function GET() {
  const cities = Object.fromEntries(newMapCities.map((c) => [c.slug, scoresOf(c.slug).filter((s) => s.place !== 'berthame' && s.fits)
    .map((s): Row => ({ id: s.id, points: s.points, why: whyHere(s) }))]));
  // with nothing changed the choice must be the programme itself, places and pairs included: otherwise the first touch of a slider would swap policies
  for (const [slug, rows] of Object.entries(cities)) {
    const { policies } = programmeOf(slug)!, say = (list: { id: string; with?: string }[]) => list.map((p) => `${p.id}<${p.with ?? ''}`).sort().join(' ');
    const now = say(choose(rows, standard, policies.filter((p) => !p.with).length).chosen.map((c) => ({ id: c.row.id, with: c.with })));
    if (now !== say(policies)) throw new Error(`src/scoring.ts: me peshat standarde, ${slug} nuk del me programin e vet: ${now}`);
  }
  const ids = [...new Set(Object.values(cities).flatMap((rows) => rows.map((r) => r.id)))];
  const core = Object.fromEntries(newMapCities.map((c) => [c.slug, scoresOf(c.slug).filter((s) => s.place === 'berthame').map(({ id, points }) => ({ id, points }))]));
  const all: Scoring = { cities, core, policies: Object.fromEntries(ids.map((id) => [id, policyCard(id)])) };
  return new Response(JSON.stringify(all), { headers: { 'Content-Type': 'application/json' } });
}
