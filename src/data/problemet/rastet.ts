/**
 * Which of our policies answers a documented case, from the hand-made links in evidence.csv (see adapt.py). For the rules page
 * (by policy) and the pop-up of a case on /problemet/ (by case). A link to a case or policy that does not exist stops the build.
 */
import evidenceCsv from '../../../scripts/local_elections/countries/albania/evidence.csv?raw';
import { cases, type Case } from './dosja.ts';
import { csvRows } from '../csv.ts';
import { policyRows } from '../politikat/rregullat.ts';

export interface CaseLink { case: Case; policy: string; title: string; theme: string; why: string }
const caseOf = new Map(cases.map((c) => [c.id, c])), policyOf = new Map(policyRows.map((p) => [p.id, p]));
export const caseLinks: CaseLink[] = csvRows(evidenceCsv, 'evidence.csv').filter((r) => r.lloji === 'dosje').map((r) => {
  const c = caseOf.get(r.id), p = policyOf.get(r.politika);
  if (!c || !p) throw new Error(`evidence.csv, rreshti ${r._line}: çështja "${r.id}" ose politika "${r.politika}" nuk njihet`);
  return { case: c, policy: p.id, title: p.title, theme: p.theme, why: r.pse };
});
export const linkedCases = new Set(caseLinks.map((l) => l.case.id)).size;
/** The policies with cases of a theme, the most cases first. */
export const casesByPolicy = (theme: string) => [...Map.groupBy(caseLinks.filter((l) => l.theme === theme), (l) => l.title)].sort((a, b) => b[1].length - a[1].length);
