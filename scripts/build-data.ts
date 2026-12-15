/**
 * Builds the data behind Plani Flamingo from the Geofabrik extract of Albania (OpenStreetMap), for all 61 bashki:
 *
 *   data/generated/national.json      every municipality with counts, access and an index per pillar, plus the country
 *   data/generated/cities/<slug>.json one municipality: its administrative units (njësi) with counts, access and index
 *   public/data/albania.json          simplified municipality outlines for the national map
 *   public/data/cities/<slug>.json    one municipality for its map: unit outlines, services and the 250 m gap grid
 *
 *   node scripts/build-data.ts            uses .cache/albania-latest.osm.pbf, downloads it if missing
 *   FLAMINGO_PBF=/path/x.osm.pbf node scripts/build-data.ts
 *
 * OpenStreetMap is the background index computed here. Over it, the reviewed corrections and quality checks of
 * services (accepted expert contributions, then the team's Shërbimet tab, merged in data/editorial/sheets.json by
 * scripts/editorial.ts) are applied before access is computed: services that do not exist or do not work are left
 * out, moved or reclassified ones follow the sheet, missing ones are added. Quality per pillar is the score of the best
 * rated service within walking distance. The map file keeps the services as OpenStreetMap has them; the map applies
 * the sheet itself, so it is current at every build.
 *
 * Units are the admin_level=8 njësi administrative. Where a unit is split into admin_level=9 "Njësia Bashkiake/
 * Administrative" (Tirana's 11 urban units, Kamëz) that cover it, those replace it. Needs GDAL (`ogr2ogr`).
 * Data © OpenStreetMap contributors, ODbL 1.0.
 */
import { execFile } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { access, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { indexPillars, pillars, type PillarKey } from '../src/data/pillars.ts';
import { qualities } from '../src/data/quality.ts';
import type { CityEditorial, ServiceEdit } from '../src/editorial/types.ts';

const run = promisify(execFile);
const ROOT = new URL('../', import.meta.url);
const CACHE = new URL('.cache/', ROOT);
const CONFIG = new URL('scripts/osmconf.ini', ROOT).pathname;
const PBF_URL = 'https://download.geofabrik.de/europe/albania-latest.osm.pbf';
const USER_AGENT = 'Flamingo Plan/0.2 (civic open-data analysis)';
const keys = Object.keys(pillars) as PillarKey[];

type Ring = [number, number][];
type Polygon = Ring[];
interface Feature { properties: Record<string, unknown>; geometry: { type: string; coordinates: any } | null }

const exists = (p: string) => access(p).then(() => true, () => false);

async function pbfPath(): Promise<string> {
  const env = process.env.FLAMINGO_PBF ?? process.env.TIRANA27_PBF;
  if (env) return env;
  const file = new URL('albania-latest.osm.pbf', CACHE).pathname;
  if (await exists(file)) return file;
  await mkdir(CACHE, { recursive: true });
  console.log(`Downloading ${PBF_URL} …`);
  const res = await fetch(PBF_URL, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`${PBF_URL} → HTTP ${res.status}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

/** One OGR layer as GeoJSON lines, cached in .cache/ while newer than the extract; read line by line (the country is large). */
async function extract(pbf: string, name: string, layer: string, where: string, each: (f: Feature) => void): Promise<void> {
  await mkdir(CACHE, { recursive: true });
  const out = new URL(`al-${name}.geojsonl`, CACHE).pathname;
  if (!(await exists(out)) || (await stat(out)).mtimeMs < (await stat(pbf)).mtimeMs) {
    console.log(`  reading ${name} …`);
    await rm(out, { force: true });
    await run('ogr2ogr', ['-f', 'GeoJSONSeq', '-lco', 'RS=NO', '-oo', `CONFIG_FILE=${CONFIG}`, '--config', 'OSM_MAX_TMPFILE_SIZE', '2000',
      '-where', where, out, pbf, layer], { maxBuffer: 1 << 26 });
  }
  for await (const line of createInterface({ input: createReadStream(out), crlfDelay: Infinity })) if (line) each(JSON.parse(line));
}
async function extractAll(pbf: string, name: string, layer: string, where: string): Promise<Feature[]> {
  const all: Feature[] = [];
  await extract(pbf, name, layer, where, (f) => all.push(f));
  return all;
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

/** Local metric projection around central Albania (equirectangular; under 2 % error from 39.6° to 42.7° N). */
const LAT0 = 41.15, KX = 111320 * Math.cos((LAT0 * Math.PI) / 180), KY = 110574;
const toXY = (lon: number, lat: number) => [lon * KX, lat * KY] as const;

function centroid(g: Feature['geometry']): [number, number] | null {
  if (!g) return null;
  if (g.type === 'Point') return g.coordinates;
  let sx = 0, sy = 0, n = 0;
  for (const poly of polygonsOf(g)) for (const [x, y] of poly[0]) { sx += x; sy += y; n++; }
  if (g.type === 'LineString') for (const [x, y] of g.coordinates) { sx += x; sy += y; n++; }
  return n ? [sx / n, sy / n] : null;
}

/** A point inside the largest outer ring (for "which municipality is this unit in"), not the average of a C-shaped outline. */
function interiorPoint(polys: Polygon[]): [number, number] | null {
  const biggest = [...polys].sort((a, b) => areaKm2([b]) - areaKm2([a]))[0];
  if (!biggest) return null;
  const c = centroid({ type: 'Polygon', coordinates: biggest });
  if (c && inPolygons(c[0], c[1], [biggest])) return c;
  // Scan horizontal lines across the bbox, from the middle outwards, for a point inside.
  const [x0, y0, x1, y1] = bboxOf([biggest]);
  for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9]) {
    const y = y0 + (y1 - y0) * f;
    for (let i = 1; i < 40; i++) { const x = x0 + ((x1 - x0) * i) / 40; if (inPolygons(x, y, [biggest])) return [x, y]; }
  }
  return c;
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

function bboxOf(polys: Polygon[]): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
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
const outline = (polys: Polygon[], tol: number) => ({
  type: 'MultiPolygon',
  coordinates: polys.filter((p) => areaKm2([p]) > (tol / 1000) ** 2).map((p) => [simplify(p[0], tol)]),
});

/** Spatial hash of points in metres, each with a quality score (-1: not rated), to answer "what is within r?" quickly. */
class Grid {
  cells = new Map<string, [number, number, number][]>();
  size: number;
  constructor(size: number) { this.size = size; }
  add(lon: number, lat: number, q = -1) {
    const [x, y] = toXY(lon, lat), k = `${Math.floor(x / this.size)},${Math.floor(y / this.size)}`;
    (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push([x, y, q]);
  }
  /** Whether anything is within r, and the best quality score within r (-1 if nothing rated is). */
  within(lon: number, lat: number, r: number): { any: boolean; q: number } {
    const [x, y] = toXY(lon, lat), cx = Math.floor(x / this.size), cy = Math.floor(y / this.size), span = Math.ceil(r / this.size);
    let any = false, q = -1;
    for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++)
      for (const [px, py, pq] of this.cells.get(`${cx + i},${cy + j}`) ?? []) {
        if (Math.hypot(px - x, py - y) > r) continue;
        any = true;
        if (pq > q) q = pq;
      }
    return { any, q };
  }
}

/** "Which polygon is this point in?" over many polygons, through a 0.05° bbox index. */
class PolyIndex {
  static STEP = 0.05;
  cells = new Map<string, number[]>();
  items: { polys: Polygon[]; bbox: [number, number, number, number] }[] = [];
  add(polys: Polygon[]): number {
    const bbox = bboxOf(polys), id = this.items.push({ polys, bbox }) - 1, s = PolyIndex.STEP;
    for (let i = Math.floor(bbox[0] / s); i <= Math.floor(bbox[2] / s); i++)
      for (let j = Math.floor(bbox[1] / s); j <= Math.floor(bbox[3] / s); j++) (this.cells.get(`${i},${j}`) ?? this.cells.set(`${i},${j}`, []).get(`${i},${j}`)!).push(id);
    return id;
  }
  find(lon: number, lat: number): number {
    for (const id of this.cells.get(`${Math.floor(lon / PolyIndex.STEP)},${Math.floor(lat / PolyIndex.STEP)}`) ?? []) {
      const { polys, bbox } = this.items[id];
      if (lon >= bbox[0] && lon <= bbox[2] && lat >= bbox[1] && lat <= bbox[3] && inPolygons(lon, lat, polys)) return id;
    }
    return -1;
  }
}

const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** "Njësia Bashkiake Nr. 10" → "Njësia 10"; "Njësia Administrative Bathore Bashkia Kamëz" → "Bathore". */
const subUnitName = (n: string) => {
  const s = n.replace(/^Njësia (Bashkiake|Administrative)\s*/, '').replace(/\s*Bashkia .*$/, '').trim();
  const nr = s.match(/^Nr\.?\s*(\d+)/);
  return nr ? `Njësia ${nr[1]}` : s;
};

const RESIDENTIAL = new Set(['yes', 'house', 'apartments', 'residential', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'farm', 'dormitory']);
const NOT_HOME = ['amenity', 'shop', 'office', 'tourism', 'healthcare', 'craft', 'industrial', 'religion', 'leisure', 'sport', 'man_made'];
const CELL = 250;
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const zero = () => Object.fromEntries(keys.map((k) => [k, 0])) as Record<PillarKey, number>;

async function main() {
  const pbf = await pbfPath();
  const fetchedAt = (await stat(pbf)).mtime.toISOString().slice(0, 10);

  // 1. Outlines: counties (6), municipalities (7), units (8) and the sub-units that replace a unit (9)
  const admin = (await extractAll(pbf, 'admin', 'multipolygons', `boundary = 'administrative' AND admin_level IN ('6','7','8','9')`))
    .map((f) => ({ level: String(f.properties.admin_level), id: Number(f.properties.osm_id), tags: tagsOf(f), polys: polygonsOf(f.geometry) }))
    .filter((a) => a.id && a.polys.length && a.tags.name);
  const counties = admin.filter((a) => a.level === '6' && a.tags.name.startsWith('Qarku'));
  const munis = admin.filter((a) => a.level === '7' && a.tags.name.startsWith('Bashkia ')).map((m) => {
    const name = m.tags['name:sq']?.replace(/^Bashkia /, '') ?? m.tags.name.replace(/^Bashkia /, '');
    const p = interiorPoint(m.polys)!;
    const county = counties.find((c) => inPolygons(p[0], p[1], c.polys));
    return { ...m, name, slug: slugify(name), county: county?.tags.name ?? '', area: areaKm2(m.polys) };
  }).sort((a, b) => a.name.localeCompare(b.name, 'sq'));
  if (munis.length < 61) console.warn(`  only ${munis.length} municipalities found`);
  const muniIndex = new PolyIndex();
  for (const m of munis) muniIndex.add(m.polys);

  const subs = admin.filter((a) => a.level === '9' && /^Njësia (Bashkiake|Administrative)/.test(a.tags.name));
  type UnitDef = { id: number; name: string; kind: 'urban' | 'rural'; polys: Polygon[]; tags: Record<string, string>; muni: number };
  const units: UnitDef[] = [];
  for (const u of admin.filter((a) => a.level === '8')) {
    const p = interiorPoint(u.polys);
    const muni = p ? muniIndex.find(p[0], p[1]) : -1;
    if (muni < 0) continue;
    const area = areaKm2(u.polys);
    const parts = subs.filter((s) => { const q = interiorPoint(s.polys); return q && inPolygons(q[0], q[1], u.polys); });
    if (parts.length > 1 && parts.reduce((a, s) => a + areaKm2(s.polys), 0) > 0.9 * area) {
      for (const s of parts) units.push({ id: s.id, name: subUnitName(s.tags.name), kind: 'urban', polys: s.polys, tags: s.tags, muni });
      continue;
    }
    // Kind is settled below, from the towns in the unit.
    units.push({ id: u.id, name: u.tags['name:sq'] ?? u.tags.name, kind: 'rural', polys: u.polys, tags: u.tags, muni });
  }
  // Sub-units with no admin_level=8 parent (Kamëz) are units of their own.
  for (const s of subs) {
    const q = interiorPoint(s.polys);
    if (!q || units.some((u) => inPolygons(q[0], q[1], u.polys))) continue;
    const muni = muniIndex.find(q[0], q[1]);
    if (muni >= 0) units.push({ id: s.id, name: subUnitName(s.tags.name), kind: 'urban', polys: s.polys, tags: s.tags, muni });
  }
  // Keep the largest of duplicate outlines with the same name in one municipality.
  const dedup = new Map<string, UnitDef>();
  for (const u of units) {
    const k = `${u.muni}|${u.name}`, o = dedup.get(k);
    if (!o || areaKm2(u.polys) > areaKm2(o.polys)) dedup.set(k, u);
  }
  const unitList = [...dedup.values()];
  const unitIndex = new PolyIndex();
  for (const u of unitList) unitIndex.add(u.polys);
  /** Municipality and unit of a point: the unit if one contains it, else the municipality alone. */
  const locate = (lon: number, lat: number): [number, number] => {
    const u = unitIndex.find(lon, lat);
    if (u >= 0) return [unitList[u].muni, u];
    return [muniIndex.find(lon, lat), -1];
  };
  console.log(`  ${munis.length} municipalities, ${unitList.length} units`);

  // 2. Services per pillar, then the team's corrections from the sheet
  const sheets: Record<string, CityEditorial> = await readFile(new URL('data/editorial/sheets.json', ROOT), 'utf8').then(JSON.parse, () => ({}));
  const edits = Object.values(sheets).flatMap((c) => c.services ?? []);
  const editOf = new Map(edits.filter((e) => e.osm).map((e) => [e.osm!, e]));
  const svcWhere = `amenity IS NOT NULL OR leisure IS NOT NULL OR healthcare IS NOT NULL OR highway IN ('bus_stop') OR public_transport IS NOT NULL OR tourism = 'museum'`;
  type Service = { pillar: PillarKey; name?: string; lon: number; lat: number; muni: number; unit: number; osm: string };
  /** As OpenStreetMap has them, for the map file. */
  const services: Service[] = [];
  /** As the team corrected them, for access: every one, also those just across a border, which still serve homes near it. */
  type Found = { pillar: PillarKey; lon: number; lat: number; points: [number, number][]; osm: string; edit?: ServiceEdit };
  const found: Found[] = [];
  const grids = Object.fromEntries(keys.map((k) => [k, new Grid(200)])) as Record<PillarKey, Grid>;
  const seen = new Set<string>();
  const addService = (f: Feature) => {
    const t = tagsOf(f);
    const pillar = keys.find((k) => pillars[k].match(t));
    if (!pillar) return;
    const c = centroid(f.geometry);
    if (!c) return;
    const isArea = f.geometry?.type !== 'Point';
    const osm = isArea ? (f.properties.osm_id ? `relation/${f.properties.osm_id}` : `way/${f.properties.osm_way_id}`) : `node/${f.properties.osm_id}`;
    // A school mapped as a node inside its own grounds is one school: dedupe by pillar + name + ~150 m.
    const key = `${pillar}|${(t.name ?? '').toLowerCase()}|${Math.round(c[0] * 700)}|${Math.round(c[1] * 900)}`;
    if (t.name && seen.has(key)) return;
    seen.add(key);
    found.push({ pillar, lon: c[0], lat: c[1], points: accessPoints(f.geometry), osm, edit: editOf.get(osm) });
    const [muni, unit] = locate(c[0], c[1]);
    if (muni >= 0) services.push({ pillar, name: t['name:sq'] ?? t.name, lon: c[0], lat: c[1], muni, unit, osm });
  };
  await extract(pbf, 'svc-points', 'points', svcWhere, addService);
  await extract(pbf, 'svc-areas', 'multipolygons', `amenity IS NOT NULL OR leisure IS NOT NULL OR healthcare IS NOT NULL OR tourism = 'museum'`, addService);
  for (const e of edits) if (!e.osm && e.pillar && e.at) found.push({ pillar: e.pillar, lon: e.at[0], lat: e.at[1], points: [e.at], osm: '', edit: e });
  // What counts: every service that works, where and as what the sheet says.
  const counted: (Found & { muni: number; unit: number })[] = [];
  for (const f of found) {
    const e = f.edit;
    if (e?.state) continue;
    const pillar = e?.pillar ?? f.pillar;
    const [lon, lat] = e?.at ?? [f.lon, f.lat];
    const points = e?.at ? [e.at] : f.points;
    const q = e?.quality ? qualities[e.quality].score : -1;
    for (const [x, y] of points) grids[pillar].add(x, y, q);
    const [muni, unit] = locate(lon, lat);
    if (muni >= 0) counted.push({ ...f, pillar, lon, lat, muni, unit });
  }
  const applied = edits.filter((e) => !e.osm || found.some((f) => f.osm === e.osm)).length;
  console.log(`  ${services.length} services; ${counted.length} counted after ${applied} of ${edits.length} edits from the sheet`);
  if (applied < edits.length) console.warn(`  ${edits.length - applied} edits name a service no longer in OpenStreetMap`);

  // 3. Homes: residential (or untyped) buildings without a business or public use, with access computed on the way
  const U = unitList.length, M = munis.length;
  const uHomes = new Array(U).fill(0), uW = new Array(U).fill(0), uReached = unitList.map(zero);
  const mHomes = new Array(M).fill(0), mW = new Array(M).fill(0), mReached = munis.map(zero);
  // Quality: weight of homes with a rated service within reach, and that weight times the best score among them.
  const uRated = unitList.map(zero), uScore = unitList.map(zero), mRated = munis.map(zero), mScore = munis.map(zero);
  const cells = new Map<string, { homes: number; w: number; covered: Record<PillarKey, number>; muni: number; unit: number; cx: number; cy: number }>();
  await extract(pbf, 'buildings', 'multipolygons', 'building IS NOT NULL', (f) => {
    const t = tagsOf(f);
    if (!RESIDENTIAL.has(t.building) || NOT_HOME.some((k) => t[k])) return;
    const c = centroid(f.geometry);
    if (!c) return;
    const [muni, unit] = locate(c[0], c[1]);
    if (muni < 0) return;
    // Weight: footprint in m² times floors where mapped, so a block of flats counts more than a single house.
    const floors = Math.min(Math.max(Number.parseInt(t['building:levels'] ?? '', 10) || 1, 1), 40);
    const w = Math.min(areaKm2(polygonsOf(f.geometry)) * 1e6, 20000) * floors;
    if (w <= 15) return;
    mHomes[muni]++; mW[muni] += w;
    if (unit >= 0) { uHomes[unit]++; uW[unit] += w; }
    const [x, y] = toXY(c[0], c[1]), cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), ck = `${cx},${cy}`;
    const cell = cells.get(ck) ?? cells.set(ck, { homes: 0, w: 0, covered: zero(), muni, unit, cx, cy }).get(ck)!;
    cell.homes++; cell.w += w;
    for (const k of keys) {
      const near = grids[k].within(c[0], c[1], pillars[k].walkM);
      if (!near.any) continue;
      mReached[muni][k] += w; cell.covered[k] += w;
      if (unit >= 0) uReached[unit][k] += w;
      if (near.q < 0) continue;
      mRated[muni][k] += w; mScore[muni][k] += w * near.q;
      if (unit >= 0) { uRated[unit][k] += w; uScore[unit][k] += w * near.q; }
    }
  });
  console.log(`  ${mHomes.reduce((a, b) => a + b, 0)} homes, ${cells.size} cells`);

  // 4. Cycleways and named places
  const cycleU = new Array(U).fill(0), cycleM = new Array(M).fill(0);
  await extract(pbf, 'cycle-lines', 'lines', `highway = 'cycleway' OR cycleway IS NOT NULL OR bicycle = 'designated' OR all_tags LIKE '%cycleway%'`, (f) => {
    const t = tagsOf(f);
    const dedicated = t.highway === 'cycleway' || ['lane', 'track'].some((v) => [t.cycleway, t['cycleway:both'], t['cycleway:left'], t['cycleway:right']].includes(v)) || (t.bicycle === 'designated' && t.highway !== 'footway');
    if (!dedicated || f.geometry?.type !== 'LineString') return;
    const cs: [number, number][] = f.geometry.coordinates;
    for (let i = 1; i < cs.length; i++) {
      const [m, u] = locate((cs[i][0] + cs[i - 1][0]) / 2, (cs[i][1] + cs[i - 1][1]) / 2);
      if (m < 0) continue;
      const [x1, y1] = toXY(...cs[i - 1]), [x2, y2] = toXY(...cs[i]), km = Math.hypot(x2 - x1, y2 - y1) / 1000;
      cycleM[m] += km; if (u >= 0) cycleU[u] += km;
    }
  });
  const placeNames: string[][] = unitList.map(() => []);
  const hasTown = new Array(U).fill(false);
  await extract(pbf, 'places', 'points', ['suburb', 'neighbourhood', 'quarter', 'village', 'town', 'city'].map((p) => `all_tags LIKE '%"place":"${p}"%'`).join(' OR '), (f) => {
    const t = tagsOf(f), c = centroid(f.geometry);
    if (!c || !t.name) return;
    const [, u] = locate(c[0], c[1]);
    if (u < 0) return;
    if (t.place === 'town' || t.place === 'city') hasTown[u] = true;
    if (!placeNames[u].includes(t.name)) placeNames[u].push(t.name);
  });
  // Urban: the split units of a city (Tirana, Kamëz), else the unit named like the municipality and any with a town in it.
  const split = new Set(unitList.filter((u) => u.kind === 'urban').map((u) => u.muni));
  unitList.forEach((u, i) => { if (!split.has(u.muni) && (hasTown[i] || slugify(u.name) === munis[u.muni].slug)) u.kind = 'urban'; });

  // 5. Rows
  const accessOf = (reached: Record<PillarKey, number>, w: number) =>
    Object.fromEntries(keys.map((k) => [k, w ? round((100 * reached[k]) / w) : 0])) as Record<PillarKey, number>;
  /** Score 0–100 of the best rated service within reach, over the homes that reach one; null where none is rated. */
  const qualityOf = (rated: Record<PillarKey, number>, score: Record<PillarKey, number>) =>
    Object.fromEntries(keys.map((k) => [k, rated[k] ? Math.round((100 * score[k]) / rated[k]) : null])) as Record<PillarKey, number | null>;
  // Equal-weight average of six mapped-service coverage measures. Bus-stop proximity is not transit quality.
  const indexOf = (a: Record<PillarKey, number>) => round(indexPillars.reduce((s, k) => s + a[k], 0) / indexPillars.length);
  const countsOf = (f: (s: { muni: number; unit: number }) => boolean) => Object.fromEntries(keys.map((k) => [k, counted.filter((s) => s.pillar === k && f(s)).length])) as Record<PillarKey, number>;
  const floorKm2 = (w: number) => round(w / 1e6, 2);
  const attribution = '© OpenStreetMap contributors (ODbL)';

  const cityRows = munis.map((m, mi) => {
    const access = accessOf(mReached[mi], mW[mi]);
    return {
      id: m.id, slug: m.slug, name: m.name, county: m.county, wikidata: m.tags.wikidata,
      population: Number(m.tags.population) ? { value: Number(m.tags.population), source: 'OpenStreetMap' } : undefined,
      areaKm2: round(m.area), homes: mHomes[mi], units: unitList.filter((u) => u.muni === mi).length,
      counts: countsOf((s) => s.muni === mi), access, index: indexOf(access), cycleKm: round(cycleM[mi]),
      quality: qualityOf(mRated[mi], mScore[mi]), rated: accessOf(mRated[mi], mW[mi]),
      floorKm2: floorKm2(mW[mi]),
      floorWithout: Object.fromEntries(keys.map((k) => [k, floorKm2(mW[mi] - mReached[mi][k])])) as Record<PillarKey, number>,
      center: interiorPoint(m.polys)!.map((v) => round(v, 4)),
    };
  });
  const ranked = [...cityRows].sort((a, b) => b.index - a.index);
  const cities = cityRows.map((c) => ({ ...c, rank: ranked.indexOf(c) + 1 }));
  const totalW = mW.reduce((a, b) => a + b, 0);
  const country = {
    homes: mHomes.reduce((a, b) => a + b, 0), cities: M, units: U,
    counts: countsOf(() => true),
    access: accessOf(Object.fromEntries(keys.map((k) => [k, mReached.reduce((s, r) => s + r[k], 0)])) as Record<PillarKey, number>, totalW),
    floorKm2: floorKm2(totalW),
  };

  await mkdir(new URL('data/generated/cities/', ROOT), { recursive: true });
  await mkdir(new URL('public/data/cities/', ROOT), { recursive: true });
  await writeFile(new URL('data/generated/national.json', ROOT), JSON.stringify({ fetchedAt, attribution, license: 'ODbL-1.0', country, cities }));
  await writeFile(new URL('public/data/albania.json', ROOT), JSON.stringify({
    fetchedAt, attribution,
    cities: munis.map((m, mi) => ({ slug: m.slug, name: m.name, index: cities[mi].index, geometry: outline(m.polys, 250) })),
  }));

  for (const [mi, m] of munis.entries()) {
    const own = unitList.map((u, i) => ({ u, i })).filter(({ u }) => u.muni === mi);
    const slugs = new Set<string>();
    const rows = own.map(({ u, i }) => {
      let slug = slugify(u.name) || String(u.id);
      while (slugs.has(slug)) slug += '-2';
      slugs.add(slug);
      const access = accessOf(uReached[i], uW[i]);
      const area = areaKm2(u.polys);
      const pop = Number(u.tags.population) || undefined;
      return {
        id: u.id, slug, name: u.name, kind: u.kind, areaKm2: round(area), homes: uHomes[i], homesPerKm2: Math.round(uHomes[i] / area),
        population: pop ? { value: pop, source: 'OpenStreetMap / Census 2011' } : undefined,
        wikidata: u.tags.wikidata, places: placeNames[i].sort((a, b) => a.localeCompare(b, 'sq')),
        counts: countsOf((s) => s.unit === i), access, cycleKm: round(cycleU[i]), index: indexOf(access),
        quality: qualityOf(uRated[i], uScore[i]), rated: accessOf(uRated[i], uW[i]),
      };
    });
    const r = [...rows].sort((a, b) => b.index - a.index);
    const withRank = rows.map((row) => ({ ...row, rank: r.indexOf(row) + 1 }));
    const unitPos = new Map(own.map(({ i }, k) => [i, k]));
    await writeFile(new URL(`data/generated/cities/${m.slug}.json`, ROOT), JSON.stringify({ fetchedAt, attribution, license: 'ODbL-1.0', city: cities[mi], units: withRank }));
    await writeFile(new URL(`public/data/cities/${m.slug}.json`, ROOT), JSON.stringify({
      fetchedAt, attribution, cell: CELL,
      municipality: outline(m.polys, 30),
      units: withRank.map((row, k) => ({ slug: row.slug, name: row.name, kind: row.kind, index: row.index, access: row.access, quality: row.quality, rated: row.rated, geometry: outline(own[k].u.polys, own[k].u.kind === 'urban' ? 8 : 25) })),
      // As OpenStreetMap has them; `u`: position in `units`. The map applies the sheet's corrections.
      services: services.filter((s) => s.muni === mi).map((s) => ({ p: s.pillar, n: s.name, c: [round(s.lon, 5), round(s.lat, 5)], o: s.osm, u: unitPos.get(s.unit) })),
      // Grid cells: corner, homes, unit (position in `units`, -1 if outside every unit) and the pillars missing for most of it.
      gaps: [...cells.values()].filter((c) => c.muni === mi && c.homes >= 5).flatMap((c) => {
        const missing = keys.filter((k) => c.covered[k] / c.w < 0.5);
        return missing.length ? [{ c: [round((c.cx * CELL) / KX, 5), round((c.cy * CELL) / KY, 5)], h: c.homes, u: unitPos.get(c.unit) ?? -1, m: missing }] : [];
      }),
    }));
  }

  console.log(`${services.length} services in ${M} municipalities, extract of ${fetchedAt}`);
  for (const c of ranked) console.log(`${String(c.index).padStart(5)}  ${c.name.padEnd(16)} ${String(c.units).padStart(3)} units ${String(c.homes).padStart(7)} homes`);
}

main().catch((e) => { console.error(e); process.exit(1); });
