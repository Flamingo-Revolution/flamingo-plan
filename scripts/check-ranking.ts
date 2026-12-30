/**
 * Checks the table of /metodologjia/shembulli/ (src/ranking.ts) in every bashki, with the standard weights, each weight alone and random mixes of them.
 * Reads the pages of a finished build: `npm run build && npm test`, or `node scripts/check-ranking.ts <folder of a build>`. Each rule below is one a reader would notice.
 */
import fs from 'node:fs';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { PLACES, ROWS, table, type Ranked, type Row } from '../src/ranking.ts';
import { alikeTo, groupWeight, leaningKeys, socialGroupKeys, standard, type Weights } from '../src/scoring.ts';

const RANDOM = 150, WORKERS = 4;
const folder = path.join((isMainThread ? process.argv[2] : workerData.build) ?? 'dist', 'metodologjia/shembulli/pjese');
if (!fs.existsSync(folder)) { console.error(`${folder} is not there: npm run build first`); process.exit(1); }

// the same random numbers every time, so that a failure can be repeated
let seed = 27;
const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const step = () => 10 * Math.floor(random() * 11);
const sets: [string, Partial<Weights>][] = [
  ['standard', {}],
  ...(['profile', 'general', 'indicators', 'osm', 'problems', 'reports', 'national', 'votes', 'promises'] as const).flatMap((k) => [0, 10, 50, 90, 100].map((v): [string, Partial<Weights>] => [`${k} ${v}`, { [k]: v }])),
  ...leaningKeys.map((k): [string, Partial<Weights>] => [`only ${k}`, Object.fromEntries(leaningKeys.map((l) => [l, l === k ? 100 : 0]))]),
  ...socialGroupKeys.map((g): [string, Partial<Weights>] => [`group ${g}`, { [groupWeight(g)]: 100 }]),
  ['every group', Object.fromEntries(socialGroupKeys.map((g) => [groupWeight(g), 100]))],
  ['everything at 0', { profile: 0, indicators: 0, problems: 0, reports: 0 }],
  ...Array.from({ length: RANDOM }, (_, i): [string, Partial<Weights>] => [`random ${i + 1}`, {
    profile: step(), indicators: step(), osm: step(), problems: step(), reports: step(), votes: random() < 0.5 ? step() : 0, promises: random() < 0.3 ? step() : 0,
    ...(random() < 0.4 ? Object.fromEntries(leaningKeys.map((k) => [k, step()])) : {}), ...Object.fromEntries(socialGroupKeys.filter(() => random() < 0.1).map((g) => [groupWeight(g), 100])),
  }]),
];

interface Example { name: string; ten: string[]; covered: string[]; policies: Ranked[] }
const cents = (n: number) => Math.round(100 * n);
const failures = new Map<string, string[]>();
let checked = 0, tables = 0;
const files = fs.readdirSync(folder).sort();
/** The bashki of this worker: every fourth one. */
const mine = isMainThread ? [] : files.filter((_, i) => i % WORKERS === workerData.nr);
for (const slug of mine) {
  const html = fs.readFileSync(path.join(folder, slug, 'index.html'), 'utf8');
  const data: Example = JSON.parse(html.match(/<script[^>]*data-example[^>]*>(.*?)<\/script>/s)![1]);
  /** The three that the text above the table says get in. */
  const said = [...html.slice(html.indexOf('ex__in')).matchAll(/<article[^>]*>\s*<h4[^>]*>(.*?)<\/h4>/gs)].map((m) => m[1].replaceAll('&#39;', "'").replaceAll('&quot;', '"').replaceAll('&amp;', '&'));
  for (const [name, own] of sets) {
    const { rows, apart } = table(data.policies, { ...standard, ...own }, data.ten, data.covered);
    tables++;
    const rule = (what: string, ok: boolean, detail = '') => { checked++; if (!ok) failures.set(what, [...(failures.get(what) ?? []), `${data.name}, ${name}${detail && `: ${detail}`}`]); };
    const total = (r: Row<Ranked>) => cents(r.now.total), inside = rows.filter((r) => r.in), leads = inside.filter((r) => !r.with), ids = [...rows, ...apart].map((r) => r.policy.id);

    rule('sorted by the total', rows.every((r, i) => !i || total(r) <= total(rows[i - 1])) && apart.every((r, i) => !i || total(r) <= total(apart[i - 1])));
    rule('places go up, the first fifteen with none missing', rows.every((r, i) => (i < ROWS ? r.place === i + 1 : r.place! > rows[i - 1].place!)));
    rule('each policy once, the ten all there', new Set(ids).size === ids.length && data.ten.every((id) => ids.includes(id)));
    rule(`${PLACES} places`, leads.length === PLACES, String(leads.length));
    const floor = Math.min(...leads.map(total));
    rule('none that is in has fewer points than the third place', inside.every((r) => total(r) >= floor));
    const over = rows.filter((r) => !r.in && total(r) > floor && !inside.some((x) => x.policy.points.excludes === r.policy.id || r.policy.points.excludes === x.policy.id));
    rule('none stays out with more points than the third place', !over.length, over.map((r) => r.policy.id).join(', '));
    rule('none stays out above one that is in', rows.every((r, i) => r.in || !rows.slice(i + 1).some((x) => x.in) || inside.some((x) => x.policy.points.excludes === r.policy.id || r.policy.points.excludes === x.policy.id)));
    rule('a place is led by the one with most points', inside.every((r) => !r.with || total(r) <= total(rows.find((x) => x.policy.id === r.with!.id)!)));
    rule('those that share a place are alike and say so both ways', inside.every((r) => (r.with ? alikeTo(r.with, r.policy) && rows.find((x) => x.policy.id === r.with!.id)!.mates.some((m) => m.id === r.policy.id) : r.mates.every((m) => inside.some((x) => x.policy.id === m.id)))));
    rule('no two places are alike', leads.every((a, i) => leads.slice(i + 1).every((b) => !alikeTo(a.policy, b.policy))));
    rule('none that contradict each other are in together', !inside.some((a) => inside.some((b) => a.policy.points.excludes === b.policy.id)));
    rule('those apart are never in and have no place', apart.every((r) => !r.in && !r.wasIn && r.place === undefined));
    rule('the parts add up to the total', [...rows, ...apart].every((r) => Math.abs(Object.values(r.now.weighted).reduce<number>((n, x) => n + (x ?? 0), 0) - r.now.total) < 0.01 && r.now.total <= r.now.max + 0.01));
    if (name === 'standard') {
      rule('nothing moves with the standard weights', rows.every((r) => r.place === r.before && r.in === r.wasIn));
      rule('with the standard weights, the three the text names', said.length === PLACES && [...said].sort().join('|') === leads.map((r) => r.policy.title).sort().join('|'), `${said.join(' | ')} ≠ ${leads.map((r) => r.policy.title).join(' | ')}`);
    }
  }
}
if (!isMainThread) parentPort!.postMessage({ checked, tables, failures });
else {
  // a worker that breaks down stops the whole check
  await Promise.all(Array.from({ length: WORKERS }, (_, nr) => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { nr, build: process.argv[2] } });
    let told = false;
    worker.on('message', (m: { checked: number; tables: number; failures: typeof failures }) => {
      told = true;
      checked += m.checked; tables += m.tables;
      for (const [what, where] of m.failures) failures.set(what, [...(failures.get(what) ?? []), ...where]);
    });
    worker.on('error', fail);
    worker.on('exit', () => (told ? done() : fail(new Error(`worker ${nr} ended without a result`))));
  })));
  if (files.length < 46) failures.set('every bashki has its page', [`${files.length} of 46`]);
  if (tables !== files.length * sets.length) failures.set('every table is checked', [`${tables} of ${files.length * sets.length}`]);
  console.log(`${files.length} bashki × ${sets.length} settings: ${tables} tables, ${checked} checks`);
  for (const [what, where] of failures) console.error(`✕ ${what}: ${where.length} times\n    ${where.slice(0, 6).join('\n    ')}`);
  if (failures.size) process.exit(1);
  console.log('✓ all rules hold');
}
