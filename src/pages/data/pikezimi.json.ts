/**
 * What the landing map needs to choose the policies again with the visitor's weights (/cilesimet/): the points of every policy that a
 * bashki may have. Fetched only when the weights are not the standard ones. Without the core, which is the same everywhere, and without
 * what is only for another kind or size of bashki.
 */
import { newMapCities } from '../../data/bashkite/cities.ts';
import { policyCard, scoresOf, whyHere } from '../../data/politikat/pershtatja.ts';
import type { Points } from '../../scoring.ts';

export interface Row { id: string; points: Points; /** Why it suits the bashki, as in the programme. */ why?: ReturnType<typeof whyHere> }
export interface Scoring { policies: Record<string, ReturnType<typeof policyCard>>; cities: Record<string, Row[]> }
export function GET() {
  const cities = Object.fromEntries(newMapCities.map((c) => [c.slug, scoresOf(c.slug).filter((s) => s.place !== 'berthame' && s.fits)
    .map((s): Row => ({ id: s.id, points: s.points, why: whyHere(s) }))]));
  const ids = [...new Set(Object.values(cities).flatMap((rows) => rows.map((r) => r.id)))];
  const all: Scoring = { cities, policies: Object.fromEntries(ids.map((id) => [id, policyCard(id)])) };
  return new Response(JSON.stringify(all), { headers: { 'Content-Type': 'application/json' } });
}
