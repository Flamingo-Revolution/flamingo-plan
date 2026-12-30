/**
 * What a bashki has already done of our policies (countries/albania/kryera.csv, see data/sources/politikat/README.md), each row from a public source we read ourselves.
 * `po`: the policy is done, so profiles.py leaves it out of that bashki's programme; `pjeserisht`: one part or one work is done, so it stays, with the note;
 * `jo`: built but not working. Read here to be shown, and checked against the promises that Faktoje found kept.
 */
import doneCsv from '../../../scripts/local_elections/countries/albania/kryera.csv?raw';
import policiesCsv from '../../../data/politikat.csv?raw';
import verdictsCsv from '../../../data/sources/politikat/premtimet-faktoje.csv?raw';
import { newMapCities } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import { measures, policies } from './politikat.ts';

export const workStates = { po: 'E kryer', pjeserisht: 'E kryer pjesërisht', jo: 'Nuk punon' } as const;
export type WorkState = keyof typeof workStates;
export interface Work { policy: string; title: string; slug: string; city: string; state: WorkState; say: string; year: string; href: string; /** The promises it answers. */ promises: string[]; /** Who outside the project confirmed it; empty until someone does. */ confirmed: string }

const titles = new Map(csvRows(policiesCsv, 'politikat.csv').filter((r) => r.lloji === 'plani27').map((r) => [r.id, r.titulli])), cityNames = new Map(newMapCities.map((c) => [c.slug, c.name]));
const promiseById = new Map(policies.map((p) => [p.id, p]));
export const works: Work[] = csvRows(doneCsv, 'kryera.csv').map((r) => {
  const wrong = (what: string): never => { throw new Error(`kryera.csv, rreshti ${r._line}: ${what}`); };
  const promises = r.premtimi.split(';').filter(Boolean);
  if (!Object.hasOwn(workStates, r.gjendja)) wrong(`gjendja "${r.gjendja}" nuk njihet`);
  for (const id of promises) if (promiseById.get(id)?.country !== 'Albania') wrong(`premtimi "${id}" nuk është te premtimet e Shqipërisë`);
  return { policy: r.politika, title: titles.get(r.politika) ?? wrong(`politika "${r.politika}" nuk njihet`), slug: r.bashkia, city: cityNames.get(r.bashkia) ?? wrong(`bashkia "${r.bashkia}" nuk njihet`),
    state: r.gjendja as WorkState, say: r.pse, year: r.viti, href: r.burimi, promises, confirmed: r.vertetuar };
});
/** A promise found kept says something about its policy: none may be forgotten here, or the policy could be suggested again. */
const listed = new Set(works.flatMap((w) => w.promises)), supporting = new Set(measures.flatMap((m) => m.policies.map((p) => p.id)));
for (const v of csvRows(verdictsCsv, 'premtimet-faktoje.csv')) if (v.i_fundit === 'po' && v.verdikti === 'po') for (const id of v.propozimi.split(';')) {
  if (supporting.has(id) && !listed.has(id)) throw new Error(`kryera.csv: mungon premtimi i mbajtur ${id} (${v.bashkia}: ${v.premtimi})`);
}
export const doneIn = (policy: string, slug: string): Work | undefined => works.find((w) => w.state === 'po' && w.policy === policy && w.slug === slug);
/** The parts already done, or built and not working, of a policy that is still open. */
export const partlyIn = (policy: string, slug: string): Work[] => works.filter((w) => w.state !== 'po' && w.policy === policy && w.slug === slug);
