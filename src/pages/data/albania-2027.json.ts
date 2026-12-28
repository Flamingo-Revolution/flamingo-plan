/**
 * /data/albania-2027.json: the national map on the new map of the 9 Oct 2026 reform, which the 2027 vote uses. Written at
 * build time from public/data/albania.json: the 33 bashki the reform leaves alone as they are, and each merged one (Berat+)
 * as one feature with `parts`, the outlines of its old bashki (units move whole), so a map can still colour each by who
 * governs it today.
 * A merged one also carries its border as lines, for the map to draw: `outer`, the edges that belong to one old bashki
 * only, and `inner`, the edges along which two of its old bashki meet. The map draws the outer border solid and the
 * inner one dotted.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { newMapCities } from '../../data/bashkite/cities.ts';
import { borders } from '../../data/bashkite/borders.ts';

type Geometry = { type: 'Polygon' | 'MultiPolygon'; coordinates: any[] };
interface Feature { slug: string; name: string; index: number; geometry: Geometry }

export function GET() {
  const src = JSON.parse(readFileSync(join(process.cwd(), 'public/data/albania.json'), 'utf8')) as { fetchedAt: string; attribution: string; cities: Feature[] };
  const old = new Map(src.cities.map((c) => [c.slug, c]));
  const cities = newMapCities.map((c) => {
    if (!c.plus) return { slug: c.slug, name: c.name, index: c.index, geometry: old.get(c.slug)!.geometry };
    const parts = c.plus.map((s) => old.get(s)!);
    return { slug: c.slug, name: c.name, index: c.index, parts: parts.map(({ slug, name, geometry }) => ({ slug, name, geometry })), ...borders(parts.map((p) => p.geometry)) };
  });
  return new Response(JSON.stringify({ ...src, cities }), { headers: { 'Content-Type': 'application/json' } });
}
