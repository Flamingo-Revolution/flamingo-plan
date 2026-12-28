/**
 * The competences a bashki holds or shares, each with the figures we have for it there, for the tab Kompetencat of /<city>/. Which figure
 * belongs to which competence is in competences.csv, beside needs.csv: `gjendja` shows how the service does and gives the colour, by the
 * limits of needs.csv; `sqaron` only informs (demand, money, partial maps) and never colours. A bad row stops the build.
 */
import linksCsv from '../../../scripts/local_elections/countries/albania/competences.csv?raw';
import policiesCsv from '../../../data/politikat.csv?raw';
import { csvRows } from '../csv.ts';
import { fields, offeredUnder, publicServices, type PublicService } from './kompetencat.ts';
import { median, show, type Programme } from './pershtatja.ts';
import { figures, groupsOf, needs, type Indicator } from './rregullat.ts';

const indicators = new Map(groupsOf(() => true).flatMap((g) => g.rows).map((i) => [i.id, i]));
interface Link { service: string; indicator: Indicator; colours: boolean; why: string }
const links: Link[] = csvRows(linksCsv, 'competences.csv').map((r) => {
  const fail = (what: string): never => { throw new Error(`competences.csv, rreshti ${r._line}: ${what}`); };
  const s = publicServices.find((x) => x.id === r.kompetenca) ?? fail(`kompetenca "${r.kompetenca}" mungon te kompetencat.csv`);
  if (s.level === 'qendrore') fail(`"${s.id}" është e qeverisë, nuk del te bashkia`);
  const indicator = indicators.get(r.treguesi) ?? fail(`treguesi "${r.treguesi}" nuk njihet ose nuk ka shifra`);
  if (!['gjendja', 'sqaron'].includes(r.roli)) fail(`roli "${r.roli}" duhet gjendja ose sqaron`);
  if (r.roli === 'gjendja' && !indicator.need) fail(`"${r.treguesi}" nuk ka kufij te needs.csv, prandaj nuk jep ngjyrë`);
  return { service: s.id, indicator, colours: r.roli === 'gjendja', why: r.pse };
});

/** From here a need is strong, as in the tab Treguesit (STRONG in rules.py); as far from the other end it is weak. */
const STRONG = 0.67;
export const states = {
  dobet: { label: 'Dobët', about: 'shifrat tregojnë mungesë të fortë' },
  mesatar: { label: 'Mesatarisht', about: 'ka mungesë, por jo të fortë' },
  mire: { label: 'Mirë', about: 'pak ose aspak mungesë' },
  shifer: { label: 'Pa vlerësim', about: 'kemi shifra, por nuk tregojnë si ecën shërbimi' },
  bosh: { label: 'Pa të dhëna', about: 'nuk kemi asnjë shifër' },
} as const;
export type State = keyof typeof states;

const stateOf = (degree: number) => (degree >= STRONG ? 'dobet' : degree > 1 - STRONG ? 'mesatar' : 'mire');
/** Indicator → where its need starts and where it is full, in words; nothing for a yes or no. */
const limits = new Map(needs.flatMap((n) => n.figures).filter((f) => !/^1 po, 0/.test(f.indicator.unit)).map((f) => [f.indicator.id,
  `Pa mungesë: ${show(f.indicator, f.none.value)}. Mungesë e plotë: ${show(f.indicator, f.full.value)}${f.none.share !== undefined || f.full.share !== undefined ? ', sipas bashkive të tjera' : ''}.`]));

const local = publicServices.filter((s) => s.level !== 'qendrore');
const size = new Map(local.map((s) => [s.id, offeredUnder(s).length]));
const total = (list: PublicService[]) => list.reduce((sum, s) => sum + size.get(s.id)!, 0);
/** The same blocks in the same order in every bashki, so that two of them can be compared. */
const groups = Object.entries(fields).map(([key, label]) => ({ key, label, items: local.filter((s) => s.field === key) }))
  .filter((g) => g.items.length).sort((a, b) => total(b.items) - total(a.items));
const competenceOf = new Map(csvRows(policiesCsv, 'politikat.csv').filter((r) => r.lloji === 'plani27').map((r) => [r.id, r.kompetenca]));

export const competencesOf = (slug: string, programme: Programme) => groups.map((g) => ({
  ...g,
  items: g.items.map((s) => {
    const rows = links.filter((l) => l.service === s.id).flatMap(({ indicator: i, colours, why }) => {
      const f = figures.get(i.id)!.get(slug);
      return f ? [{ name: i.name, unit: i.unit, source: i.source, regional: i.regional, value: show(i, f.value), median: median(i), why, degree: colours ? f.degree : null, state: colours && f.degree !== null ? stateOf(f.degree) as State : null, limits: colours ? limits.get(i.id) ?? '' : '' }] : [];
    });
    const degrees = rows.flatMap((r) => (r.degree === null ? [] : [r.degree]));
    const mean = degrees.reduce((a, b) => a + b, 0) / degrees.length;
    const state: State = !rows.length ? 'bosh' : !degrees.length ? 'shifer' : stateOf(mean);
    return {
      id: s.id, name: s.name, shared: s.level === 'e-ndarë', size: size.get(s.id)!, state, rows, does: s.municipality, promise: s.candidate,
      policies: [...programme.policies, ...programme.core].filter((p) => competenceOf.get(p.id) === s.id).map(({ id, title }) => ({ id, title })),
    };
  }),
}));
