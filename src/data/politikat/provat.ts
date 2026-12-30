/**
 * Whether a policy has worked where it was tried: data/sources/politikat/provat.csv (see its README), one study or review per policy of ours.
 * Only shown (PolicyEvidence.astro): it gives no points and has no say in the programmes (maintainer, 30 December 2026).
 */
import evidenceCsv from '../../../data/sources/politikat/provat.csv?raw';
import { csvRows } from '../csv.ts';
import { policyRows } from './rregullat.ts';

/** The levels, the strongest first; the last is for the policies without a row. */
export const levels = {
  provuar: { label: 'Ka funksionuar diku tjetër', about: 'Një studim e mati efektin, para dhe pas ose duke krahasuar me vende pa këtë politikë.' },
  mundshme: { label: 'E mundshme', about: 'Provat janë të tërthorta: masin diçka të ngjashme, ose nuk e ndajnë dot shkakun.' },
  perzier: { label: 'Efekt i vogël ose i përzier', about: 'Studimet gjetën efekt të vogël, ose vetëm për një pjesë të asaj që synon politika.' },
  paprovuar: { label: 'E paprovuar', about: 'Kërkuam dhe nuk gjetëm asnjë studim që e mat.' },
  pakontrolluar: { label: 'Ende pa kontrolluar', about: 'Nuk kemi kërkuar ende studime, ose nuk i konfirmuam dot ato që gjetëm.' },
} as const;
export type Level = keyof typeof levels;
export interface Evidence { level: Level; /** What the study found, and what it does not say about our policy. */ finding: string; but: string; /** Where and when, who wrote it. */ where: string; source: string; href: string }

const titles = new Set(policyRows.map((p) => p.id));
const found = new Map<string, Evidence>();
for (const r of csvRows(evidenceCsv, 'provat.csv')) {
  const wrong = (what: string): never => { throw new Error(`provat.csv, rreshti ${r._line}: ${what}`); };
  if (!titles.has(r.politika)) wrong(`politika "${r.politika}" nuk njihet`);
  if (found.has(r.politika)) wrong(`politika "${r.politika}" është dy herë`);
  if (!Object.hasOwn(levels, r.shkalla) || r.shkalla === 'pakontrolluar') wrong(`shkalla "${r.shkalla}" nuk njihet`);
  if (!r.gjetja) wrong('mungon gjetja');
  if (r.shkalla !== 'paprovuar' && !(r.vendi && r.viti && r.burimi && /^https:\/\//.test(r.url))) wrong('duhen vendi, viti, burimi dhe url');
  found.set(r.politika, { level: r.shkalla as Level, finding: r.gjetja, but: r.mase, where: [r.vendi, r.viti].filter(Boolean).join(', '), source: r.burimi, href: r.url });
}
const none: Evidence = { level: 'pakontrolluar', finding: levels.pakontrolluar.about, but: '', where: '', source: '', href: '' };
export const evidenceFor = (id: string): Evidence => found.get(id) ?? none;
/** How many of our policies have each level, for /metodologjia/#provat. */
export const counted = (Object.keys(levels) as Level[]).map((key) => ({ key, ...levels[key], n: policyRows.filter((p) => evidenceFor(p.id).level === key).length }));
