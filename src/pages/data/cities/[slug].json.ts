/**
 * /data/cities/<slug>-plus.json: the map file of a merged ("Plus") bashki of the 2026 reform, written at build time by
 * joining the files of the old bashki in public/data/cities/. Units move whole: their outlines, services and gap cells
 * are concatenated, the unit index `u` of each service and cell shifted, and a service listed twice kept once.
 * `outer` is its own border and `inner` the border between its old bashki, which the maps on its pages draw as yellow dots
 * (src/data/bashkite/borders.ts).
 * The files of the 61 bashki of today stay static in public/.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { partsOf, plusSlug, receiverSlugs } from '../../../data/bashkite/reform.ts';
import { borders } from '../../../data/bashkite/borders.ts';

type Geometry = { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown[] };
interface MapFile { fetchedAt: string; attribution: string; cell: number; municipality: Geometry; outer?: unknown; inner?: unknown; units: unknown[]; services: { o?: string; u: number }[]; gaps: { u: number }[] }

export function getStaticPaths() {
  return receiverSlugs.map((r) => ({ params: { slug: plusSlug(r) } }));
}

const polys = (g: Geometry) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

export function GET({ params }: { params: { slug: string } }) {
  const files = partsOf(params.slug).map((s) => JSON.parse(readFileSync(join(process.cwd(), 'public/data/cities', `${s}.json`), 'utf8')) as MapFile);
  const out: MapFile = { ...files[0], municipality: { type: 'MultiPolygon', coordinates: files.flatMap((f) => polys(f.municipality)) }, ...borders(files.map((f) => f.municipality as any)), units: [], services: [], gaps: [] };
  const seen = new Set<string>();
  for (const f of files) {
    const shift = out.units.length;
    out.units.push(...f.units);
    for (const s of f.services) {
      if (s.o && seen.has(s.o)) continue;
      if (s.o) seen.add(s.o);
      out.services.push({ ...s, u: s.u + shift });
    }
    out.gaps.push(...f.gaps.map((g) => ({ ...g, u: g.u + shift })));
  }
  return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json' } });
}
