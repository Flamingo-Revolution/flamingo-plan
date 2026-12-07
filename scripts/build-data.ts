/**
 * Builds the data behind Tirana27 from the Geofabrik extract of Albania (OpenStreetMap):
 *
 *   src/data/units.json     the 24 administrative units of Bashkia Tiranë with counts, access and an index per pillar
 *   src/data/services.json  every civic service counted, as points for the map
 *   src/data/gaps.json      a 250 m grid of homes, with how many pillars are within walking distance
 *
 *   node scripts/build-data.ts            uses .cache/albania-latest.osm.pbf, downloads it if missing
 *   TIRANA27_PBF=/path/x.osm.pbf node scripts/build-data.ts
 *
 * Needs GDAL (`ogr2ogr`). Data © OpenStreetMap contributors, ODbL 1.0.
 */
import { execFile } from 'node:child_process';
import { access, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { pillars, type PillarKey } from '../src/data/pillars.ts';

const run = promisify(execFile);
const ROOT = new URL('../', import.meta.url);
const CACHE = new URL('.cache/', ROOT);
const CONFIG = new URL('scripts/osmconf.ini', ROOT).pathname;
const PBF_URL = 'https://download.geofabrik.de/europe/albania-latest.osm.pbf';
const USER_AGENT = 'Tirana27/0.1 (civic open-data analysis)';

/** OSM relation ids: 11 urban units of the former city and 13 former communes. */
const UNITS: { id: number; name: string; kind: 'urban' | 'rural' }[] = [
  ...[11182885, 11182884, 11182886, 11182887, 11182883, 11182882, 11182881, 11182888, 11182889, 11182880, 11182890].map((id, i) => ({ id, name: `Njësia ${i + 1}`, kind: 'urban' as const })),
  ...([
    [1250095, 'Kashar'], [1250099, 'Dajt'], [1250112, 'Farkë'], [1250122, 'Vaqarr'], [1250097, 'Zall-Herr'],
    [1250115, 'Pezë'], [1250107, 'Petrelë'], [1250120, 'Ndroq'], [1250119, 'Baldushk'], [1250094, 'Bërzhitë'],
    [1250124, 'Krrabë'], [1250105, 'Zall-Bastar'], [1250118, 'Shëngjergj'],
  ] as const).map(([id, name]) => ({ id, name, kind: 'rural' as const })),
];
const MUNICIPALITY = 1250113;

type Ring = [number, number][];
type Polygon = Ring[];
interface Feature { properties: Record<string, unknown>; geometry: { type: string; coordinates: any } | null }

const exists = (p: string) => access(p).then(() => true, () => false);

async function pbfPath(): Promise<string> {
  if (process.env.TIRANA27_PBF) return process.env.TIRANA27_PBF;
  const file = new URL('albania-latest.osm.pbf', CACHE).pathname;
  if (await exists(file)) return file;
  await mkdir(CACHE, { recursive: true });
  console.log(`Downloading ${PBF_URL} …`);
  const res = await fetch(PBF_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`${PBF_URL} → HTTP ${res.status}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/** One OGR layer as GeoJSON features, cached in .cache/ while newer than the extract. */
async function extract(pbf: string, name: string, layer: string, where: string, extra: string[] = []): Promise<Feature[]> {
  await mkdir(CACHE, { recursive: true });
  const out = new URL(`${name}.geojsonl`, CACHE).pathname;
  if (!(await exists(out)) || (await stat(out)).mtimeMs < (await stat(pbf)).mtimeMs) {
    console.log(`  reading ${name} …`);
    await run('ogr2ogr', ['-f', 'GeoJSONSeq', '-lco', 'RS=NO', '-oo', `CONFIG_FILE=${CONFIG}`, '--config', 'OSM_MAX_TMPFILE_SIZE', '2000',
      ...extra, '-where', where, out, pbf, layer], { maxBuffer: 1 << 26 });
  }
  return (await readFile(out, 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l));
}

const tagsOf = (f: Feature): Record<string, string> => {
  const t: Record<string, string> = {};
  for (const [k, v] of Object.entries(f.properties)) if (typeof v === 'string') t[k] = v;
  const all = f.properties.all_tags;
  if (all && typeof all === 'object') Object.assign(t, all);
  else if (typeof all === 'string') try { Object.assign(t, JSON.parse(all)); } catch { /* not JSON */ }
  return t;
};

const polygonsOf = (g: Feature['geometry']): Polygon[] =>
  !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];

function inRing(x: number, y: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inPolygons = (x: number, y: number, polys: Polygon[]) => polys.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));

/** Local metric projection around Tirana (equirectangular, good to well under 1 % here). */
const LAT0 = 41.33, KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KY = 110574;
const toXY = (lon: number, lat: number) => [lon * KX, lat * KY] as const;

function centroid(g: Feature['geometry']): [number, number] | null {
  if (!g) return null;
  if (g.type === 'Point') return g.coordinates;
  let sx = 0, sy = 0, n = 0;
  for (const poly of polygonsOf(g)) for (const [x, y] of poly[0]) { sx += x; sy += y; n++; }
  if (g.type === 'LineString') for (const [x, y] of g.coordinates) { sx += x; sy += y; n++; }
  return n ? [sx / n, sy / n] : null;
}

/** Access points of a feature: the point itself, or the outline of an area every ~40 m (a park is reached at its edge). */
function accessPoints(g: Feature['geometry']): [number, number][] {
  if (!g) return [];
  if (g.type === 'Point') return [g.coordinates];
  const pts: [number, number][] = [];
  for (const poly of polygonsOf(g)) {
    let last: readonly [number, number] | null = null;
    for (const [lon, lat] of poly[0]) {
      const xy = toXY(lon, lat);
      if (!last || Math.hypot(xy[0] - last[0], xy[1] - last[1]) > 40) { pts.push([lon, lat]); last = xy; }
    }
  }
  return pts.length ? pts : [centroid(g)!].filter(Boolean) as [number, number][];
}

function areaKm2(polys: Polygon[]): number {
  let a = 0;
  for (const p of polys) p.forEach((ring, i) => {
    let s = 0;
    for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
      const [x1, y1] = toXY(...ring[j]), [x2, y2] = toXY(...ring[k]);
      s += x1 * y2 - x2 * y1;
    }
    a += (i === 0 ? 1 : -1) * Math.abs(s / 2);
  });
  return a / 1e6;
}

/** Douglas–Peucker in metres, for light map outlines. */
function simplify(ring: Ring, tol: number): Ring {
  if (ring.length < 5) return ring;
  const xy = ring.map(([lon, lat]) => toXY(lon, lat));
  const keep = new Uint8Array(ring.length); keep[0] = keep[ring.length - 1] = 1;
  const stack: [number, number][] = [[0, ring.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    let max = 0, idx = -1;
    const [ax, ay] = xy[a], [bx, by] = xy[b], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      // A closed ring starts and ends on the same point: measure from that point instead of a zero-length segment.
      const d = len < 1e-6 ? Math.hypot(xy[i][0] - ax, xy[i][1] - ay) : Math.abs(dy * xy[i][0] - dx * xy[i][1] + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return ring.filter((_, i) => keep[i]).map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]);
}

/** Spatial hash of points in metres, to answer "is anything within r?" quickly. */
class Grid {
  cells = new Map<string, [number, number][]>();
  size: number;
  constructor(size: number) { this.size = size; }
  add(lon: number, lat: number) {
    const [x, y] = toXY(lon, lat), k = `${Math.floor(x / this.size)},${Math.floor(y / this.size)}`;
    (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push([x, y]);
  }
  near(lon: number, lat: number, r: number): number {
    const [x, y] = toXY(lon, lat), cx = Math.floor(x / this.size), cy = Math.floor(y / this.size), span = Math.ceil(r / this.size);
    let best = Infinity;
    for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++)
      for (const [px, py] of this.cells.get(`${cx + i},${cy + j}`) ?? []) best = Math.min(best, Math.hypot(px - x, py - y));
    return best;
  }
}

const RESIDENTIAL = new Set(['yes', 'house', 'apartments', 'residential', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'farm', 'dormitory']);
const NOT_HOME = ['amenity', 'shop', 'office', 'tourism', 'healthcare', 'craft', 'industrial', 'religion', 'leisure', 'sport', 'man_made'];

async function main() {
  const pbf = await pbfPath();
  const fetchedAt = (await stat(pbf)).mtime.toISOString().slice(0, 10);
  const conf = { BBOX: ['-spat', '19.58', '41.11', '20.25', '41.52'] };

  // 1. Outlines
  const ids = [MUNICIPALITY, ...UNITS.map((u) => u.id)].map((id) => `'${id}'`).join(',');
  const outlines = await extract(pbf, 'units', 'multipolygons', `osm_id IN (${ids})`);
  const byId = new Map(outlines.map((f) => [Number(f.properties.osm_id), f]));
  const muni = polygonsOf(byId.get(MUNICIPALITY)?.geometry ?? null);
  if (!muni.length) throw new Error('Bashkia Tiranë outline not found in the extract');
  const units = UNITS.map((u) => {
    const f = byId.get(u.id);
    if (!f) throw new Error(`Unit ${u.name} (${u.id}) not found`);
    const tags = tagsOf(f);
    return { ...u, polys: polygonsOf(f.geometry), tags };
  });
  const unitAt = (lon: number, lat: number) => units.findIndex((u) => inPolygons(lon, lat, u.polys));

  // 2. Services per pillar
  const svcWhere = `amenity IS NOT NULL OR leisure IS NOT NULL OR healthcare IS NOT NULL OR highway IN ('bus_stop') OR public_transport IS NOT NULL OR tourism = 'museum'`;
  const raw = [
    ...(await extract(pbf, 'svc-points', 'points', svcWhere, conf.BBOX)),
    ...(await extract(pbf, 'svc-areas', 'multipolygons', `amenity IS NOT NULL OR leisure IS NOT NULL OR healthcare IS NOT NULL OR tourism = 'museum'`, conf.BBOX)),
  ];
  type Service = { pillar: PillarKey; name?: string; lon: number; lat: number; unit: number; osm: string; pts: [number, number][] };
  const services: Service[] = [];
  const seen = new Set<string>();
  for (const f of raw) {
    const t = tagsOf(f);
    const pillar = (Object.keys(pillars) as PillarKey[]).find((k) => pillars[k].match(t));
    if (!pillar) continue;
    const c = centroid(f.geometry);
    if (!c || !inPolygons(c[0], c[1], muni)) continue;
    const isArea = f.geometry?.type !== 'Point';
    const osmId = isArea ? (f.properties.osm_id ? `relation/${f.properties.osm_id}` : `way/${f.properties.osm_way_id}`) : `node/${f.properties.osm_id}`;
    // A school mapped as a node inside its own grounds is one school: dedupe by pillar + name + ~150 m.
    const key = `${pillar}|${(t.name ?? '').toLowerCase()}|${Math.round(c[0] * 700)}|${Math.round(c[1] * 900)}`;
    if (t.name && seen.has(key)) continue;
    seen.add(key);
    services.push({ pillar, name: t['name:sq'] ?? t.name, lon: c[0], lat: c[1], unit: unitAt(c[0], c[1]), osm: osmId, pts: accessPoints(f.geometry) });
  }

  // 3. Homes: residential (or untyped) buildings without a business or public use
  const buildings = await extract(pbf, 'buildings', 'multipolygons', 'building IS NOT NULL', conf.BBOX);
  const homes: { lon: number; lat: number; unit: number; w: number }[] = [];
  for (const f of buildings) {
    const t = tagsOf(f);
    if (!RESIDENTIAL.has(t.building) || NOT_HOME.some((k) => t[k])) continue;
    const c = centroid(f.geometry);
    if (!c) continue;
    const unit = unitAt(c[0], c[1]);
    // Weight: footprint in m² times floors where mapped, so a block of flats counts more than a single house.
    const floors = Math.min(Math.max(Number.parseInt(t['building:levels'] ?? '', 10) || 1, 1), 40);
    const w = Math.min(areaKm2(polygonsOf(f.geometry)) * 1e6, 20000) * floors;
    if (unit >= 0 && w > 15) homes.push({ lon: c[0], lat: c[1], unit, w });
  }

  // 4. Cycleways and named places
  const lines = await extract(pbf, 'cycle-lines', 'lines', `highway = 'cycleway' OR cycleway IS NOT NULL OR bicycle = 'designated' OR all_tags LIKE '%cycleway%'`, conf.BBOX);
  const cycleKm = new Array(units.length).fill(0);
  for (const f of lines) {
    const t = tagsOf(f);
    const dedicated = t.highway === 'cycleway' || ['lane', 'track'].some((v) => [t.cycleway, t['cycleway:both'], t['cycleway:left'], t['cycleway:right']].includes(v)) || (t.bicycle === 'designated' && t.highway !== 'footway');
    if (!dedicated || f.geometry?.type !== 'LineString') continue;
    const cs: [number, number][] = f.geometry.coordinates;
    for (let i = 1; i < cs.length; i++) {
      const u = unitAt((cs[i][0] + cs[i - 1][0]) / 2, (cs[i][1] + cs[i - 1][1]) / 2);
      if (u < 0) continue;
      const [x1, y1] = toXY(...cs[i - 1]), [x2, y2] = toXY(...cs[i]);
      cycleKm[u] += Math.hypot(x2 - x1, y2 - y1) / 1000;
    }
  }
  const placePts = await extract(pbf, 'places', 'points', `all_tags LIKE '%"place":"suburb"%' OR all_tags LIKE '%"place":"neighbourhood"%' OR all_tags LIKE '%"place":"quarter"%' OR all_tags LIKE '%"place":"village"%'`, conf.BBOX);
  const placeNames: string[][] = units.map(() => []);
  for (const f of placePts) {
    const t = tagsOf(f), c = centroid(f.geometry);
    if (!c || !t.name) continue;
    const u = unitAt(c[0], c[1]);
    if (u >= 0 && !placeNames[u].includes(t.name)) placeNames[u].push(t.name);
  }

  // 5. Access: share of homes within walking distance of each pillar
  const grids = Object.fromEntries((Object.keys(pillars) as PillarKey[]).map((k) => [k, new Grid(200)])) as Record<PillarKey, Grid>;
  for (const s of services) for (const [lon, lat] of s.pts) grids[s.pillar].add(lon, lat);
  const keys = Object.keys(pillars) as PillarKey[];
  const reached = units.map(() => Object.fromEntries(keys.map((k) => [k, 0])) as Record<PillarKey, number>);
  const homeCount = new Array(units.length).fill(0);
  const homeWeight = new Array(units.length).fill(0);
  const CELL = 250;
  const cells = new Map<string, { homes: number; w: number; covered: Record<PillarKey, number>; unit: number; cx: number; cy: number }>();
  for (const h of homes) {
    homeCount[h.unit]++; homeWeight[h.unit] += h.w;
    const [x, y] = toXY(h.lon, h.lat), cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), ck = `${cx},${cy}`;
    const cell = cells.get(ck) ?? cells.set(ck, { homes: 0, w: 0, covered: Object.fromEntries(keys.map((k) => [k, 0])) as Record<PillarKey, number>, unit: h.unit, cx, cy }).get(ck)!;
    cell.homes++; cell.w += h.w;
    for (const k of keys) if (grids[k].near(h.lon, h.lat, pillars[k].walkM) <= pillars[k].walkM) { reached[h.unit][k] += h.w; cell.covered[k] += h.w; }
  }

  const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  const unitRows = units.map((u, i) => {
    const access = Object.fromEntries(keys.map((k) => [k, homeWeight[i] ? round((100 * reached[i][k]) / homeWeight[i]) : 0])) as Record<PillarKey, number>;
    const counts = Object.fromEntries(keys.map((k) => [k, services.filter((s) => s.unit === i && s.pillar === k).length])) as Record<PillarKey, number>;
    const area = areaKm2(u.polys);
    const pop = Number(u.tags.population) || undefined;
    return {
      id: u.id, slug: u.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-'),
      name: u.name, kind: u.kind, areaKm2: round(area), homes: homeCount[i], homesPerKm2: Math.round(homeCount[i] / area),
      population: pop ? { value: pop, source: 'OpenStreetMap / Census 2011' } : undefined,
      wikidata: u.tags.wikidata, places: placeNames[i].sort((a, b) => a.localeCompare(b, 'sq')),
      counts, access, cycleKm: round(cycleKm[i]),
      index: round(keys.reduce((s, k) => s + access[k] * pillars[k].weight, 0) / keys.reduce((s, k) => s + pillars[k].weight, 0)),
    };
  });
  // Rank by index; level 1–5 in fifths, like Locals' dynamics
  const ranked = [...unitRows].sort((a, b) => b.index - a.index);
  const withRank = unitRows.map((r) => ({ ...r, rank: ranked.indexOf(r) + 1 }));

  const totalHomes = homes.length;
  const totalWeight = homeWeight.reduce((a, b) => a + b, 0);
  const floorKm2 = (w: number) => round(w / 1e6, 2);
  const city = {
    homes: totalHomes,
    areaKm2: round(areaKm2(muni)),
    counts: Object.fromEntries(keys.map((k) => [k, services.filter((s) => s.pillar === k && s.unit >= 0).length])),
    access: Object.fromEntries(keys.map((k) => [k, round((100 * reached.reduce((s, r) => s + r[k], 0)) / totalWeight)])),
    cycleKm: round(cycleKm.reduce((a, b) => a + b, 0)),
    /** Residential floor area (km²) beyond walking distance of each pillar. */
    floorKm2: floorKm2(totalWeight),
    floorWithout: Object.fromEntries(keys.map((k) => [k, floorKm2(totalWeight - reached.reduce((s, r) => s + r[k], 0))])),
  };

  const attribution = '© OpenStreetMap contributors (ODbL)';
  const geo = (u: (typeof units)[number]) => ({ type: 'MultiPolygon', coordinates: u.polys.map((p) => [simplify(p[0], u.kind === 'urban' ? 8 : 25)]) });
  await writeFile(new URL('src/data/units.json', ROOT), JSON.stringify({
    fetchedAt, attribution, license: 'ODbL-1.0', city,
    municipality: { type: 'MultiPolygon', coordinates: muni.map((p) => [simplify(p[0], 30)]) },
    units: withRank.map((r, i) => ({ ...r, geometry: geo(units[i]) })),
  }));
  await writeFile(new URL('src/data/services.json', ROOT), JSON.stringify({
    fetchedAt, attribution,
    services: services.filter((s) => s.unit >= 0).map((s) => ({ p: s.pillar, n: s.name, c: [round(s.lon, 5), round(s.lat, 5)], o: s.osm })),
  }));
  await writeFile(new URL('src/data/gaps.json', ROOT), JSON.stringify({
    fetchedAt, attribution, cell: CELL,
    cells: [...cells.values()].filter((c) => c.homes >= 5).map((c) => ({
      c: [round((c.cx * CELL) / KX, 5), round((c.cy * CELL) / KY, 5)], h: c.homes, u: c.unit,
      m: keys.filter((k) => c.covered[k] / c.w < 0.5),
    })),
  }));
  console.log(`${services.length} services, ${totalHomes} homes, ${cells.size} cells, extract of ${fetchedAt}`);
  for (const r of ranked) console.log(`${String(r.index).padStart(5)}  ${r.name.padEnd(12)} ${String(r.homes).padStart(6)} homes  ${keys.map((k) => `${k}:${r.access[k]}`).join(' ')}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
