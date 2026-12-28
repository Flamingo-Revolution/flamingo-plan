/**
 * Studies, plans, evaluations and reports on the bashki, one per document: data/sources/studimet/studimet.csv (see its README). A document is
 * tied to our policies through evidence.csv, which also says why; a KLSH audit has the id of its case in dosje-vendore.csv, so
 * the reasons written for the case count for it too. For /studimet/, and the link to them from /grantet/.
 */
import studiesCsv from '../../../data/sources/studimet/studimet.csv?raw';
import sourcesCsv from '../../../scripts/local_elections/countries/albania/burimet.csv?raw';
import evidenceCsv from '../../../scripts/local_elections/countries/albania/evidence.csv?raw';
import { authors, backs } from '../../scoring.ts';
import { newMapCities } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import { measures } from './politikat.ts';
import { isPlus, partsOf } from '../bashkite/reform.ts';
import { policyRows } from './rregullat.ts';
import type { MapMode } from '../../components/NationalMap.astro';

/** Who wrote it. */
export const origins: Record<string, string> = { agjenci: 'Agjencitë e zhvillimit', nderkombetar: 'Organizatat ndërkombëtare', vendas: 'Institucionet shqiptare' };
export const fields: Record<string, string> = {
  arsimi: 'Arsimi', bujqesia: 'Bujqësia', ekonomia: 'Ekonomia', energjia: 'Energjia', infrastruktura: 'Infrastruktura', klima: 'Klima dhe fatkeqësitë', mbetjet: 'Mbetjet', qeverisja: 'Qeverisja dhe financat',
  strehimi: 'Strehimi', shendetesia: 'Shëndetësia', sociale: 'Shërbimet sociale', transporti: 'Transporti', trashegimia: 'Trashëgimia', turizmi: 'Turizmi', uji: 'Uji dhe kanalizimet', urbanistika: 'Urbanistika',
};

const list = (s: string) => s.split(';').filter(Boolean);
const rowOf = new Map(newMapCities.flatMap((c) => [c.slug, ...(isPlus(c.slug) ? partsOf(c.slug) : [])].map((s) => [s, c.slug] as const)));
const titles = new Map(policyRows.map((p) => [p.id, p.title]));
/** Only a policy with European proposals has an entry on /politikat/. */
const listed = new Set(measures.filter((m) => m.policies.length).map((m) => m.recommendation ?? m.id));

/** The types of institution and the points a report of each gives a policy when it supports it and when it asks for it (`si` in evidence.csv): burimet.csv. */
export const reportTypes = csvRows(sourcesCsv, 'burimet.csv').map((r) => ({ id: r.lloji, name: r.emri, points: { mbeshtet: Number(r.mbeshtet), kerkon: Number(r.kerkon) }, why: r.pse, institutions: list(r.institucionet) }));
// the browser counts with the same points, from src/scoring.ts
for (const [id, { points }] of Object.entries(authors)) {
  const own = reportTypes.find((t) => t.id === id)?.points;
  if (own?.mbeshtet !== points.mbeshtet || own.kerkon !== points.kerkon) throw new Error(`burimet.csv: pikët e "${id}" nuk janë si te src/scoring.ts`);
}

export interface StudyPolicy { id: string; title: string; why: string[]; listed: boolean }
const policiesOf = new Map<string, StudyPolicy[]>();
for (const r of csvRows(evidenceCsv, 'evidence.csv')) {
  const title = titles.get(r.politika), own = policiesOf.get(r.id) ?? [], same = own.find((p) => p.id === r.politika);
  if (!title) throw new Error(`evidence.csv, rreshti ${r._line}: politika "${r.politika}" nuk njihet`);
  const how = (backs as Record<string, string>)[r.si], why = `${how}: ${r.pse}`;
  if (!how) throw new Error(`evidence.csv, rreshti ${r._line}: si "${r.si}" nuk njihet`);
  if (same) same.why.push(why); else own.push({ id: r.politika, title, why: [why], listed: listed.has(r.politika) });
  policiesOf.set(r.id, own);
}

export interface Study {
  id: string; title: string; origin: string; /** The one behind it first; the bashki are one. */ institutions: string[]; /** The exact author and who paid, where the institution does not say it already. */ by: string; year: string; kind: string; fields: string[];
  /** The bashki it names, on the new map; none: the whole country. */ cities: string[];
  /** What it finds or puts first; empty when we have not read it. */ says: string; read: 'po' | 'pjesërisht' | 'jo'; state: string; url: string; policies: StudyPolicy[];
}
const seen = new Set<string>();
export const studies: Study[] = csvRows(studiesCsv, 'studimet.csv').map((r) => {
  const fail = (what: string): never => { throw new Error(`studimet.csv, rreshti ${r._line}: ${what}`); };
  if (seen.has(r.id)) fail(`id "${r.id}" del dy herë`);
  seen.add(r.id);
  if (!origins[r.burimi]) fail(`burimi "${r.burimi}" nuk njihet`);
  if (!['po', 'pjesërisht', 'jo'].includes(r.i_lexuar)) fail(`i_lexuar "${r.i_lexuar}" nuk njihet`);
  return {
    id: r.id, title: r.titulli, origin: r.burimi, institutions: list(r.institucioni).length ? list(r.institucioni) : fail('pa institucion'), year: r.viti, kind: r.lloji, says: r.prioritetet, read: r.i_lexuar as Study['read'], state: r.gjendja, url: r.url,
    by: [!list(r.institucioni).includes(r.hartuesi) && r.hartuesi, r.financuesi && !list(r.institucioni).some((i) => r.financuesi.includes(i) || i === r.financuesi) && !(r.hartuesi && r.financuesi.includes(r.hartuesi)) && `pagoi ${r.financuesi}`].filter(Boolean).join(' · '),
    fields: list(r.fushat).map((f) => (fields[f] ? f : fail(`fusha "${f}" nuk njihet`))),
    cities: [...new Set(list(r.bashkite).map((c) => rowOf.get(c) ?? fail(`bashkia "${c}" nuk njihet`)))],
    policies: policiesOf.get(r.id) ?? [],
  };
}).sort((a, b) => Number(!!b.says) - Number(!!a.says) || b.year.localeCompare(a.year) || a.title.localeCompare(b.title, 'sq'));
/** By bashki of the new map. */
export const studiesOf = (slug: string) => studies.filter((s) => s.cities.includes(slug));

const bands = [{ from: 1, label: '1' }, { from: 2, label: '2–4' }, { from: 5, label: '5–9' }, { from: 10, label: '10 e më shumë' }], ramp = ['#cfe0f0', '#8fb8dc', '#4a86c0', '#1d4f8c'], nothing = '--surface-alt';
const mode = (id: string, label: string, keep: (s: Study) => boolean): MapMode => ({
  id, label, legend: [{ color: nothing, label: 'asnjë i gjetur' }, ...bands.map((b, i) => ({ color: ramp[i], label: b.label }))],
  cities: Object.fromEntries(newMapCities.map((c) => {
    const own = studiesOf(c.slug).filter(keep), by = new Map<string, number>();
    for (const s of own) by.set(s.institutions[0], (by.get(s.institutions[0]) ?? 0) + 1);
    const top = [...by].sort((a, b) => b[1] - a[1]), rest = top.slice(4).reduce((n, [, k]) => n + k, 0);
    return [c.slug, {
      color: own.length ? ramp[bands.findLastIndex((b) => own.length >= b.from)] : nothing, href: `#${c.slug}`,
      tip: own.length ? `<b>${own.length}</b> ${own.length === 1 ? 'dokument' : 'dokumente'}<br>${[...top.slice(0, 4).map(([name, n]) => `${name}: ${n}`), ...(rest ? [`të tjera: ${rest}`] : [])].join('<br>')}` : 'asnjë i gjetur',
    }];
  })),
});
export const studiesMaps: MapMode[] = [mode('gjithsej', 'Të gjitha', () => true), ...Object.entries(origins).map(([id, label]) => mode(id, label, (s) => s.origin === id))];
