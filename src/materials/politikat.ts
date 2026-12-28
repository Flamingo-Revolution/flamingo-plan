/**
 * The policies the editor's menu "Politikat" lists for a bashki (/data/materiale/<slug>.json), by points there (scores.csv), each with
 * the problem it answers in that bashki. Build time only.
 */
import printed from '../../data/generated/adapt/materials.json' with { type: 'json' };
import { policyCard, scoresOf, type Score } from '../data/politikat/pershtatja.ts';
import { needs } from '../data/politikat/rregullat.ts';
import { printedBody, type PrintedPolicy } from './kit.ts';
import { problemOf } from './problemet.ts';
import { shorten } from './profili.ts';

export interface PolicyChoice {
  title: string; body: string; theme: string;
  /** False when it is only for another kind or size of bashki. */
  fits: boolean;
  /** The problem it answers; `found`: something shows it in this bashki. */
  issue: string; found: boolean;
  /**
   * The problem as the materials print it: a sentence with its figure (phrases.csv) and source, or, without a figure, only the statement.
   * Missing when the bashki has a figure and it does not show the problem.
   */
  print?: { line: string; source?: string };
}
interface Printed { policies: (PrintedPolicy & { id: string })[]; problems: Record<string, { value: string; text: string; source: string } | undefined> }
const facts = printed as unknown as Record<string, Printed>;
/** The short lines written for the materials; the other policies get the first sentence of their description, as in the Excel. */
const short = new Map(Object.values(facts).flatMap((x) => x.policies.map((p) => [p.id, p.body] as const)));

/** A need that only says there are documented cases: no statement of a problem. */
const onlyCases = (name: string) => name.startsWith('Raste të dokumentuara');
/** The needs each policy answers, by the rules, also where the bashki has no figure for them. */
const needOf = (id: string) => needs.find((n) => !onlyCases(n.name) && n.policies.some((p) => p.id === id))?.name;
/** The problem in general words. A documented case is never printed by itself: it can name people under investigation. */
function statementOf(id: string): string {
  const said = needOf(id) ?? problemOf[id];
  if (!said) throw new Error(`problemet.ts: mungon problemi i politikës "${id}"`);
  return said;
}

/** What it tries to fix, always by name, then what shows it here: a figure, a documented case or a report; or that nothing does. */
function issueOf(s: Score): Pick<PolicyChoice, 'issue' | 'found' | 'print'> {
  const statement = { line: statementOf(s.id) };
  const links = (key: string) => s.parts.find((p) => p.key === key)?.links ?? [];
  const [example] = links('problems'), [report] = links('reports');
  const need = s.needs.filter((n) => n.figures.length).sort((a, b) => b.strength - a.strength)[0];
  if (example && (!need || onlyCases(need.name))) return { issue: `${example.label} (rast i dokumentuar${example.state && `, ${example.state}`})`, found: true, print: statement };
  if (need) {
    const [f] = need.figures, figure = `${f.name}: ${f.now}${f.median && `, mesi i bashkive ${f.median}`}`;
    return need.strength > 0 ? { issue: `${need.name}. ${figure}${need.disputed ? ' (burimet nuk pajtohen)' : ''}`, found: true, print: onlyCases(need.name) ? statement : { line: need.name } } : { issue: `${need.name}. Këtu shifra nuk e tregon: ${figure}`, found: false };
  }
  return { issue: `${statement.line}. ${report ? `${report.say} (${report.label})` : 'Nuk kemi shifër për këtë bashki.'}`, found: false, print: statement };
}

export const policyChoices = (slug: string): PolicyChoice[] => scoresOf(slug).filter((s) => !s.done).map((s) => {
  const card = policyCard(s.id), own = facts[slug].policies.find((x) => x.id === s.id), p = facts[slug].problems[s.id], line = p && `${p.value} ${p.text}`;
  return {
    // A "|" would split the title from its line in the field `politikat`.
    title: card.title.replaceAll('|', ','), body: own ? printedBody(own) : short.get(s.id) ?? shorten(card.body), theme: s.theme.label, fits: s.fits,
    ...(line ? { issue: line, found: true, print: { line, source: p.source } } : issueOf(s)),
  };
});
