/** Each municipality's annual budget and medium-term budget programme (PBA), from data/sources/buxheti/buxheti.csv. */
import budgetCsv from '../../data/sources/buxheti/buxheti.csv?raw';
import { parseCsv } from './history.ts';

export interface BudgetDoc {
  /** 2026-2028 (current year) or 2027-2029 (being prepared). */
  cycle: string;
  label: string;
  /** false: a draft, phase I–II or consultation document. */
  final: boolean;
  url: string;
  note: string;
}

const bySlug = new Map<string, BudgetDoc[]>();
for (const r of parseCsv(budgetCsv, 'buxheti.csv')) {
  const docs = bySlug.get(r.slug) ?? [];
  docs.push({ cycle: r.cycle, label: r.label, final: r.status === 'perfundimtar', url: r.url, note: r.note });
  bySlug.set(r.slug, docs);
}

export const budgetDocsOf = (slug: string): BudgetDoc[] => bySlug.get(slug) ?? [];
