/**
 * Borders inside a merged bashki of the 9 Oct 2026 reform, for the maps to draw: `outer`, the edges of its old bashki
 * that face outside, and `inner`, the edges along which two of its old bashki meet (drawn as yellow dots). Used by
 * /data/albania-2027.json (the national map) and /data/cities/<slug>-plus.json (the map on its own page).
 */
type Point = [number, number];
type Geometry = { type: 'Polygon' | 'MultiPolygon'; coordinates: any[] };
const polys = (g: Geometry) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

// Distance, in degrees, from a point to a segment; two borders closer than EPS (about 300 m) are taken to be the same line.
const EPS = 3e-3;
function dist([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}
/** Whether a point is inside the rings (even–odd, so holes count as outside). */
function inside([x, y]: Point, edges: [Point, Point][]) {
  let c = false;
  for (const [[ax, ay], [bx, by]] of edges) if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c;
  return c;
}
/**
 * Whether segment a–b lies on the border with another part: its ends and middle each lie near that part's outline or
 * inside its area. Neighbouring outlines were simplified apart, so they can drift a few hundred metres from each other
 * and a long straight edge on one side can cut across the curves of the other.
 */
const along = (a: Point, b: Point, edges: [Point, Point][]) => {
  const m: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return edges.length > 0 && [a, m, b].every((p) => inside(p, edges) || edges.some(([u, v]) => dist(p, u, v) < EPS));
};
const edgesOf = (rings: Point[][]) => rings.flatMap((r) => r.slice(1).map((p, i) => [r[i], p] as [Point, Point]));

/**
 * Split the rings of the parts into runs of outer edges and runs of inner edges, in ring order. An edge is inner when it
 * runs along the border of another part; the outlines do not always have a point on both sides, so this is a test of
 * distance, not of equal points. A shared border is drawn once, from the part that comes first.
 */
export function borders(parts: Geometry[]) {
  const ringsOf = parts.map((g) => polys(g).flat() as Point[][]);
  const edges = ringsOf.map(edgesOf);
  const outer: Point[][] = [], inner: Point[][] = [];
  ringsOf.forEach((rings, i) => {
    const before = edges.filter((_, j) => j < i), after = edges.filter((_, j) => j > i);
    for (const r of rings) {
      // kind: 'outer', 'inner' (drawn here) or 'skip' (shared with an earlier part, drawn there)
      let run: Point[] = [], kind = '';
      const close = () => { if (run.length > 1 && kind !== 'skip') (kind === 'inner' ? inner : outer).push(run); run = []; };
      for (let k = 1; k < r.length; k++) {
        const a = r[k - 1], b = r[k];
        const next = before.some((e) => along(a, b, e)) ? 'skip' : after.some((e) => along(a, b, e)) ? 'inner' : 'outer';
        if (next !== kind) { close(); kind = next; }
        if (!run.length) run.push(a);
        run.push(b);
      }
      close();
    }
  });
  return { outer: { type: 'MultiLineString', coordinates: outer }, inner: { type: 'MultiLineString', coordinates: inner } };
}

