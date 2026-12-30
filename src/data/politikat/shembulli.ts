/**
 * The example of /metodologjia/shembulli/ for any bashki: ten of our policies and why three of them get in. Only the ten are picked here, by one rule for all,
 * so that they show every way a policy is left out; the points, the reasons and the programme are those of scores.csv and programmes.json. The questions are the
 * rules of choose() in adapt.py in plain words: change them there and here together. A bashki where the ten cannot be found stops the build.
 */
import { programmeOf, scoresOf, type Programme, type Score } from './pershtatja.ts';
import { alikeTo } from '../../scoring.ts';
import { needs } from './rregullat.ts';
import { testsOf } from './testi.ts';

/** How many of the ten are in the programme: those with the first places. */
export const PLACES = 3;
export const part = (s: Score, key: string) => s.parts.find((p) => p.key === key)!;
export interface Step { title: string; about: string; out: string; items: { score: Score; why: string }[]; /** How many remain after it. */ left: number }
export interface Example { rows: Score[]; chosen: Score[]; steps: Step[]; out: Map<string, string>; scores: Score[]; programme: Programme; /** What the core already answers (ranking.ts). */ covered: string[] }

const suits = (s: Score) => s.fits && s.holds;
const questions: { title: string; about: string; out: string; stops: (s: Score) => boolean }[] = [
  { title: 'A i shkon kësaj bashkie?', about: 'Shohim për çfarë lloj bashkie është bërë dhe nëse plotësohen kushtet e saj.', out: 'Nuk i shkon bashkisë', stops: (s) => !suits(s) },
  { title: 'A e përjashtojnë shifrat?', about: 'Një politikë mund të jetë e mirë, por shifrat të tregojnë se këtu nuk duhet. Disa janë zgjedhje politike: ato nuk i vendosin të dhënat.', out: 'Nuk e kërkojnë shifrat', stops: (s) => s.state === 'jo' || s.state === 'zgjedhje' },
  { title: 'A ka vend për të?', about: 'Hyjnë politikat me më shumë pikë, por një për çdo problem dhe asnjë që kundërshton një tjetër. Dy shumë të ngjashme ndajnë një vend. Vendet e fundit ruhen për çfarë kërkon lloji i bashkisë.', out: 'Nuk pati vend', stops: () => true },
];

export function exampleOf(slug: string): Example {
  const fail = (what: string): never => { throw new Error(`src/data/politikat/shembulli.ts, ${slug}: ${what}`); };
  const scores = scoresOf(slug), programme = programmeOf(slug) ?? fail('nuk ka program'); // the highest first
  const leads = scores.filter((s) => s.place === 'program' && !programme.policies.find((p) => p.id === s.id)!.with).sort((a, b) => a.points.order! - b.points.order!);
  const chosen = leads.slice(0, PLACES), free = scores.filter((s) => s.place === '');
  const at = (s: Score) => questions.findIndex((q) => q.stops(s));
  /** The first of each kind, then the next ones of any of them, up to `n`. */
  const some = (n: number, ...kinds: ((s: Score) => boolean)[]) => {
    const first = kinds.flatMap((is) => free.find(is) ?? []);
    return [...new Set([...first, ...free.filter((s) => kinds.some((is) => is(s)))])].slice(0, n);
  };
  const leadOf = (s: Score) => s.points.problem;
  const core = scores.filter((s) => s.place === 'berthame'), lowest = Math.min(...leads.map((s) => s.total));
  /** Why one that suits, and that the figures do not rule out, is not in: the limits of choose(), in its order. */
  /** Whether the policies of every programme already answer its problem. */
  const isCovered = (s: Score) => { const of = needs.find((n) => n.name === leadOf(s)); return of?.theme === 'qeverisja' && of.policies.some((p) => core.some((c) => c.id === p.id)); };
  const limit = (s: Score): { kind: string; why: string } => {
    const rival = leads.find((p) => p.points.excludes === s.id || s.points.excludes === p.id);
    if (rival) return { kind: 'kunder', why: `Bie ndesh me “${rival.title}”, që është në program.` };
    const alike = scores.filter((p) => p.place === 'program' && p.points.group && p.points.group === s.points.group);
    if (alike.length > 1) return { kind: 'grupi', why: `Është e ngjashme me ${alike.map((p) => `“${p.title}”`).join(' dhe ')}, që zënë bashkë një vend. Më shumë se dy nuk hyjnë.` };
    const need = leadOf(s);
    if (isCovered(s)) return { kind: 'berthama', why: 'Problemin e mbulojnë politikat e qeverisjes së pastër, që janë në çdo bashki.' };
    const by = need && scores.find((p) => p.place === 'program' && leadOf(p) === need);
    if (by) return { kind: 'problemi', why: `Të njëjtit problem, “${need}”, i përgjigjet “${by.title}”.` };
    return { kind: 'vendi', why: s.total > lowest ? 'Ka pikë sa për të hyrë, por vendet e fundit ruhen për çfarë kërkon lloji i bashkisë.' : 'Dhjetë vendet i zunë politika që dalin para saj.' };
  };
  /** More points than the third place and like one of the three: the last part of the page lets it in beside that one, so it is no example of one left out. */
  const joins = (s: Score) => s.total >= Math.min(...chosen.map((c) => c.total)) && chosen.some((c) => alikeTo(c, s));
  // one that the rules can choose has a number in their order; a planning principle has none
  const beaten = free.filter((s) => at(s) === 2 && s.points.order !== undefined && !joins(s)), limits = new Map(beaten.map((s) => [s.id, limit(s)]));
  const rows = [
    ...chosen,
    ...some(2, (s) => !s.fits, (s) => s.fits && !s.holds),
    ...some(2, (s) => at(s) === 1 && s.state === 'jo', (s) => at(s) === 1 && s.state === 'zgjedhje'),
    ...some(3, ...[...new Set([...limits.values()].map((l) => l.kind))].map((kind) => (s: Score) => limits.get(s.id)?.kind === kind)),
  ].sort((a, b) => scores.indexOf(a) - scores.indexOf(b));
  if (rows.length !== 10 || chosen.length !== PLACES) fail(`dolën ${rows.length} politika dhe ${chosen.length} në program, jo 10 dhe ${PLACES}`);

  const tests = new Map(testsOf(slug).map((t) => [t.id, t]));
  const why = (s: Score, step: number): string => {
    if (step === 0) return s.fits ? `Kushtet nuk plotësohen: ${s.limits.map((l) => `${l.name.toLowerCase()} ${l.now}`).join(', ')}.` : part(s, 'profile').why;
    if (step === 1) return tests.get(s.id)!.why;
    return limits.get(s.id)!.why;
  };
  const stopped = new Map(rows.filter((s) => !chosen.includes(s)).map((s) => [s.id, at(s)]));
  let left = rows.length;
  const steps = questions.map(({ title, about, out }, n) => {
    const items = rows.filter((s) => stopped.get(s.id) === n).map((score) => ({ score, why: why(score, n) }));
    left -= items.length;
    return { title, about, out, items, left };
  });
  if (left !== PLACES) fail(`pas pyetjeve mbeten ${left}, jo ${PLACES}`);
  return { rows, chosen, steps, out: new Map([...stopped].map(([id, n]) => [id, questions[n].out])), scores, programme, covered: free.filter(isCovered).map((s) => s.id) };
}
