/**
 * The map of a bashki for the materials (`map:<slug>:<w>x<h>` in a design, kit.ts): where homes are beyond walking
 * distance of two or more services, as the 250 m cells of the map on the city's page, over the outlines of its units.
 * Drawn as SVG from the same file as that map (public/data/cities/<slug>.json, or the -plus file of a merged bashki),
 * without a base map, so it prints sharp at any size and stays vector in "SVG për ndryshim". Browser only (client.ts).
 *
 * Colours are the kit's (paper, ink, the pinks), so the scheme of the editor recolours the map with the rest.
 */
import { c } from './kit.ts';

type Point = [number, number];
type Geometry = { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown[] };
interface MapFile {
  municipality: Geometry;
  outer?: { coordinates: Point[][] };
  inner?: { coordinates: Point[][] };
  units: { kind: string; geometry: Geometry }[];
  gaps: { c: Point; m: string[] }[];
}

/** Same projection as scripts/local_elections/osm.py and the map on the city's page, so the 250 m cells line up. */
const KX = 111320 * Math.cos((41.15 * Math.PI) / 180);
const KY = 110574;
const CELL = 250;
/** Light: two or three services missing; strong: four or more. */
export const mapColors = { few: '#ff9fc9', many: c.strong, inner: '#f5c400' };

const files = new Map<string, Promise<MapFile>>();
function load(slug: string): Promise<MapFile> {
  if (!files.has(slug)) {
    const p = fetch(`${import.meta.env.BASE_URL}data/cities/${slug}.json`).then((r) => {
      if (!r.ok) throw new Error(`map ${slug}: ${r.status}`);
      return r.json() as Promise<MapFile>;
    });
    p.catch(() => files.delete(slug));
    files.set(slug, p);
  }
  return files.get(slug)!;
}

const rings = (g: Geometry) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat() as Point[][];
const project = ([lon, lat]: Point): Point => [lon * KX, -lat * KY];
interface Box { x0: number; y0: number; x1: number; y1: number }
const boxOf = (pts: Point[]): Box => {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of pts) { const [x, y] = project(p); b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
  return b;
};
const area = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0);
const pad = (b: Box, k: number): Box => { const dx = (b.x1 - b.x0) * k, dy = (b.y1 - b.y0) * k; return { x0: b.x0 - dx, y0: b.y0 - dy, x1: b.x1 + dx, y1: b.y1 + dy }; };

/** The map as an SVG document of w × h px. */
export async function mapSvg(slug: string, w: number, h: number): Promise<string> {
  const d = await load(slug);
  // The whole bashki; or its towns, where most homes are, when they are a small part of a large one (as the page's map).
  const whole = boxOf(rings(d.municipality).flat());
  const towns = d.units.filter((u) => u.kind === 'urban').flatMap((u) => rings(u.geometry).flat());
  const tb = towns.length ? boxOf(towns) : undefined;
  const b = tb && area(tb) < area(whole) / 6 ? pad(tb, 0.25) : pad(whole, 0.03);
  // Metres per px, so that the box fits; centred.
  const s = Math.max((b.x1 - b.x0) / w, (b.y1 - b.y0) / h);
  const x0 = (b.x0 + b.x1) / 2 - (w * s) / 2, y0 = (b.y0 + b.y1) / 2 - (h * s) / 2;
  const xy = (p: Point) => { const [x, y] = project(p); return `${Math.round(x - x0)} ${Math.round(y - y0)}`; };
  const path = (rs: Point[][], close: boolean) => rs.map((r) => `M${r.map(xy).join('L')}${close ? 'Z' : ''}`).join('');
  const cells = (keep: (n: number) => boolean) => d.gaps.filter((g) => keep(g.m.length)).map((g) => {
    const [x, y] = project(g.c);
    return `M${Math.round(x - x0)} ${Math.round(y - y0 - CELL)}h${CELL}v${CELL}h-${CELL}Z`;
  }).join('');
  const px = (n: number) => (n * s).toFixed(1);
  const W = Math.round(w * s), H = Math.round(h * s);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}">`,
    `<rect width="${W}" height="${H}" fill="${c.paper}"/>`,
    `<path d="${path(d.units.flatMap((u) => rings(u.geometry)), true)}" fill="#ffffff" fill-rule="evenodd" stroke="#9a9a94" stroke-width="${px(1.2)}" stroke-linejoin="round"/>`,
    `<path d="${cells((n) => n >= 2 && n <= 3)}" fill="${mapColors.few}"/>`,
    `<path d="${cells((n) => n >= 4)}" fill="${mapColors.many}"/>`,
    d.inner ? `<path d="${path(d.inner.coordinates, false)}" fill="none" stroke="${mapColors.inner}" stroke-width="${px(4)}" stroke-dasharray="0 ${px(10)}" stroke-linecap="round"/>` : '',
    `<path d="${d.outer ? path(d.outer.coordinates, false) : path(rings(d.municipality), true)}" fill="none" stroke="${c.ink}" stroke-width="${px(3)}" stroke-linejoin="round"/>`,
    '</svg>',
  ].join('');
}

/** A grey box with a note, when the map file does not load (offline): the rest of the material still draws. */
export const mapMissing = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${c.paper}"/>` +
  `<text x="${w / 2}" y="${h / 2}" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(w / 30)}" fill="#56554f">Harta nuk u ngarkua</text></svg>`;
