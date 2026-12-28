/** Five years of enterprises and permits per bashki (INSTAT, data/sources/ekonomia/ndermarrjet-vite.csv). A merged bashki is the sum of its parts. */
import yearsCsv from '../../../data/sources/ekonomia/ndermarrjet-vite.csv?raw';
import { csvRows } from '../csv.ts';
import { isPlus, partsOf } from '../bashkite/reform.ts';

const rows = csvRows(yearsCsv, 'ndermarrjet-vite.csv');
export const years = [...new Set(rows.map((r) => Number(r.viti)))].sort();
const first = years[0], last = years.at(-1)!;
/** null when INSTAT hides a part; the country is the sum of what is given. */
const sum = (key: string, year: number, slugs?: string[]) => {
  const own = rows.filter((r) => Number(r.viti) === year && (!slugs || slugs.includes(r.bashkia)));
  return slugs && own.some((r) => r[key] === '') ? null : own.reduce((t, r) => t + Number(r[key]), 0);
};
const change = (key: string, slugs?: string[]) => { const a = sum(key, first, slugs), z = sum(key, last, slugs); return a && z !== null ? 100 * (z / a - 1) : null; };
const difference = (key: string, slugs?: string[]) => { const a = sum(key, first, slugs), z = sum(key, last, slugs); return a === null || z === null ? null : z - a; };
const changes = (slugs?: string[]) => ({
  /** %, from the end of the first year to the end of the last. */
  all: change('ndermarrje', slugs)!, companies: change('persona_juridike', slugs), women: change('drejtuar_nga_gra', slugs),
  /** A count, not a rate: many bashki have only a few of them. */
  ten: difference('me_10_plus_te_punesuar', slugs),
});
export const nationChange = changes();
export const changeOf = (slug: string) => changes(isPlus(slug) ? partsOf(slug) : [slug]);
export const nationYears = years.map((y) => ({ year: y, values: ['ndermarrje', 'persona_juridike', 'drejtuar_nga_gra', 'me_10_plus_te_punesuar', 'leje_ndertimi', 'siperfaqja_lejeve_m2', 'vlera_lejeve_mln_leke'].map((k) => sum(k, y)!) }));
