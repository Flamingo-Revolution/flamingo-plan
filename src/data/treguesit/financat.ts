/**
 * The money of each bashki: AMVV's finance indicators for 2024 (data/sources/amvv/smp-2024.csv, read off the report's charts) and
 * the 2026 state transfer. AMVV gives no totals, so a merged bashki (Berat+) and the country are weighted means of their parts:
 * amounts per resident by the Census 2023 population, shares by the money they are a share of. Approximate, and said so on the page.
 */
import smpCsv from '../../../data/sources/amvv/smp-2024.csv?raw';
import transfersCsv from '../../../data/sources/buxheti/transfertat.csv?raw';
import censusCsv from '../../../data/sources/instat/census-2023-municipal.csv?raw';
import { csvRows } from '../csv.ts';
import { isPlus, partsOf } from '../bashkite/reform.ts';

const population = new Map(csvRows(censusCsv, 'census-2023-municipal.csv').map((r) => [r.slug, Number(r.population)]));
const transfers = new Map(csvRows(transfersCsv, 'transfertat.csv').map((r) => [r.slug, 1000 * Number(r.totali_mije_lek)]));
const smp = new Map(csvRows(smpCsv, 'smp-2024.csv').filter((r) => r.fusha === 'financat').map((r) => [`${r.slug}/${r.tregues}`, r.vlera === '' ? null : Number(r.vlera)]));

const parts = [...population.keys()].map((slug) => {
  const read = (id: string) => {
    const v = smp.get(`${slug}/${id}`);
    if (v === undefined) throw new Error(`smp-2024.csv: no ${id} for ${slug}`);
    return v;
  };
  const known = (id: string) => { const v = read(id); if (v === null) throw new Error(`smp-2024.csv: ${id} is empty for ${slug}`); return v; };
  const people = population.get(slug)!, own = known('te_ardhurat_e_veta_per_fryme'), budget = known('buxheti_per_fryme');
  const autonomy = known('autonomia_vendore'), executed = known('ekzekutimi_i_buxhetit');
  return {
    slug, people, transfer: transfers.get(slug)! / people, own, budget, autonomy, executed,
    invested: known('investime_per_fryme'), investedShare: known('pesha_e_investimeve'), staffShare: known('pesha_e_personelit'),
    /** null: no bar in the report, which means either zero or not reported. */
    arrears: read('pesha_e_detyrimeve_te_papaguara'),
    income: (people * own) / autonomy, spent: people * budget, planned: (people * budget) / executed,
  };
});
type Part = (typeof parts)[number];

function combine(rows: Part[], skipEmpty = false) {
  const mean = (value: (p: Part) => number, weight: (p: Part) => number) => rows.reduce((t, p) => t + value(p) * weight(p), 0) / rows.reduce((t, p) => t + weight(p), 0);
  const withArrears = rows.filter((p) => p.arrears !== null);
  return {
    /** Lekë per resident: own revenue, whole budget and investment 2024; state transfer 2026. */
    own: mean((p) => p.own, (p) => p.people), budget: mean((p) => p.budget, (p) => p.people), invested: mean((p) => p.invested, (p) => p.people), transfer: mean((p) => p.transfer, (p) => p.people),
    /** %: own revenue in all revenue, spent of the plan, investment and staff in the budget, unpaid bills against the budget. */
    autonomy: mean((p) => p.autonomy, (p) => p.income), executed: mean((p) => p.executed, (p) => p.planned),
    investedShare: mean((p) => p.investedShare, (p) => p.spent), staffShare: mean((p) => p.staffShare, (p) => p.spent),
    arrears: withArrears.length === rows.length || skipEmpty ? withArrears.reduce((t, p) => t + p.arrears! * p.spent, 0) / withArrears.reduce((t, p) => t + p.spent, 0) : null,
  };
}
export const nationFinance = combine(parts, true);
export const financeOf = (slug: string) => combine((isPlus(slug) ? partsOf(slug) : [slug]).map((s) => parts.find((p) => p.slug === s)!));
