/** Treemap layout, used at build time and again in the browser when the width or the filter changes. */
export interface Box { x: number; y: number; w: number; h: number }
/** Binary-split treemap: halve the total weight, cut across the longer side, repeat. Keeps the order given.
 *  `aspect` above 1 favours wide boxes, so that long words fit on one line. */
export function treemap(weights: number[], box: Box, aspect = 1): Box[] {
  if (weights.length < 2) return weights.map(() => box);
  const total = weights.reduce((a, b) => a + b, 0);
  let cut = 1, sum = weights[0];
  while (cut < weights.length - 1 && Math.abs(sum + weights[cut] - total / 2) <= Math.abs(sum - total / 2)) sum += weights[cut++];
  const f = sum / total, wide = box.w >= box.h * aspect;
  const first = wide ? { ...box, w: box.w * f } : { ...box, h: box.h * f };
  const second = wide ? { ...box, x: box.x + box.w * f, w: box.w * (1 - f) } : { ...box, y: box.y + box.h * f, h: box.h * (1 - f) };
  return [...treemap(weights.slice(0, cut), first, aspect), ...treemap(weights.slice(cut), second, aspect)];
}

/** Header height and padding of a group; they match the CSS of the page. */
const HEAD = 34, PAD = 6;
/** Area of one service in px²; the room every block gets for its name and every group for its header, counted in services. */
const UNIT = 1800, ROOM = 6.5, HEADER = 9;
export interface Laid { height: number; groups: { box: Box; tiles: Box[] }[]; inner: (b: Box) => { w: number; h: number } }
/** Groups of blocks, each block as large as its number of services (plus its name). Below 700 px the groups are stacked.
 *  When few blocks are left they grow, up to GROW times, to fill `fill` px of height. */
const GROW = 5;
export function layout(groups: number[][], width: number, fill = 0): Laid {
  const inner = (b: Box) => ({ w: b.w - 2 * PAD, h: b.h - HEAD - PAD });
  const weights = groups.map((g) => g.reduce((sum, n) => sum + n + ROOM, HEADER));
  let height = 0, boxes: Box[];
  const total = weights.reduce((a, b) => a + b, 0), stacked = width < 700;
  const natural = stacked ? ((total - HEADER * groups.length) * UNIT) / (width - 2 * PAD) : (total * UNIT) / width;
  const unit = UNIT * Math.min(GROW, Math.max(1, (fill - (stacked ? groups.length * (HEAD + PAD) : 0)) / natural));
  if (stacked) {
    boxes = weights.map((x) => {
      const h = ((x - HEADER) * unit) / (width - 2 * PAD) + HEAD + PAD, box = { x: 0, y: height, w: width, h };
      height += h;
      return box;
    });
  } else {
    height = (total * unit) / width;
    boxes = treemap(weights, { x: 0, y: 0, w: width, h: height });
  }
  return { height, inner, groups: groups.map((g, i) => ({ box: boxes[i], tiles: treemap(g.map((n) => n + ROOM), { x: 0, y: 0, ...inner(boxes[i]) }, 1.7) })) };
}
/** A box as CSS percentages of its parent. */
export const place = (b: Box, w: number, h: number) => ({ left: `${((b.x / w) * 100).toFixed(3)}%`, top: `${((b.y / h) * 100).toFixed(3)}%`, width: `${((b.w / w) * 100).toFixed(3)}%`, height: `${((b.h / h) * 100).toFixed(3)}%` });
