/**
 * Work and living standard per bashki: age, education, returns and household goods from the Census 2023, and the labour market
 * of its qark (labour force survey 2025), because INSTAT gives no employment by bashki. A merged bashki is the sum of its parts.
 */
import censusCsv from '../../../data/sources/instat/census-2023-municipal.csv?raw';
import labourCsv from '../../../data/sources/instat/lfs-2025-prefectures.csv?raw';
import factsCsv from '../../../data/generated/layers/facts.csv?raw';
import { counties } from '../bashkite/cities.ts';
import { csvRows } from '../csv.ts';
import { isPlus, partsOf } from '../bashkite/reform.ts';

type Row = Record<string, string>;
const census = new Map(csvRows(censusCsv, 'census-2023-municipal.csv').map((r) => [r.slug, r]));
const total = (rows: Row[], ...keys: string[]) => rows.reduce((t, r) => t + keys.reduce((n, k) => {
  if (!r[k]) throw new Error(`census-2023-municipal.csv: no ${k} for ${r.slug}`);
  return n + Number(r[k]);
}, 0), 0);
const shares = (rows: Row[]) => ({
  workingAge: (100 * total(rows, 'age_15_64')) / total(rows, 'population'),
  tertiary: (100 * total(rows, 'edu_short_tertiary', 'edu_bachelor', 'edu_master_doctorate')) / total(rows, 'pop_15_plus'),
  returned: (100 * total(rows, 'returned_since_2011')) / total(rows, 'population'),
  car: (100 * total(rows, 'hh_car')) / total(rows, 'households'),
  computer: (100 * total(rows, 'hh_computer')) / total(rows, 'households'),
});

/** Social protection of a qark, 2024 (SHSSH and ISSH, through data/generated/layers/facts.csv). */
const regional = new Map(csvRows(factsCsv, 'facts.csv').filter((r) => r.place.startsWith('region:')).map((r) => [`${r.place.slice(7)}/${r.variable}`, Number(r.value)]));
const social = (qark: string, key: string) => {
  const v = regional.get(`${qark}/social.${key}`);
  if (v === undefined) throw new Error(`facts.csv: no social.${key} for region:${qark}`);
  return v;
};

/** The sectors as shares of the employed, %. */
const sectors = (rows: Row[]) => {
  const n = (k: string) => rows.reduce((t, r) => t + Number(r[k]), 0);
  return { employed: n('employed'), agriculture: (100 * n('employed_agriculture')) / n('employed'), industry: (100 * n('employed_industry')) / n('employed'), services: (100 * n('employed_services')) / n('employed') };
};
const labour = csvRows(labourCsv, 'lfs-2025-prefectures.csv');
export const qarks = labour.map((r) => {
  const county = counties.find((c) => c.cities.some((x) => census.get(x.slug)?.qark === r.prefecture));
  if (!county) throw new Error(`lfs-2025-prefectures.csv: no qark "${r.prefecture}"`);
  return { id: r.prefecture, name: county.short, employment: Number(r.employment_rate), unemployment: Number(r.unemployment_rate), aid: social(r.prefecture, 'economic_aid_share'), pensioners: social(r.prefecture, 'pensioners_share'), ...sectors([r]) };
}).sort((a, b) => a.name.localeCompare(b.name, 'sq'));

export const nationWork = { ...shares([...census.values()]), ...sectors(labour) };
export function workOf(slug: string) {
  const rows = (isPlus(slug) ? partsOf(slug) : [slug]).map((s) => census.get(s)!);
  return { ...shares(rows), qark: qarks.find((q) => q.id === rows[0].qark)! };
}
