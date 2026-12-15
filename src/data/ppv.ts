/** Each municipality's Plani i Përgjithshëm Vendor (PPV) on the AKPT site, from data/sources/akpt/ppv.csv. */
import ppvCsv from '../../data/sources/akpt/ppv.csv?raw';
import { parseCsv } from './history.ts';

export interface Ppv {
  /** The municipality's AKPT page with the decision, regulation, plan and maps. */
  page: string;
  /** false: the page says the plan is still being drafted ("Në proces hartimi"). */
  approved: boolean;
  /** ISO dates of the original KKT approval and of the latest change, if any. */
  approvedOn?: string;
  changedOn?: string;
  changes: number;
}

const bySlug = new Map<string, Ppv>(parseCsv(ppvCsv, 'ppv.csv').map((r) => [r.slug, {
  page: r.akpt_page,
  approved: r.status === 'miratuar',
  approvedOn: r.ppv_date || undefined,
  changedOn: r.latest_date || undefined,
  changes: Number(r.changes) || 0,
}]));

export const ppvOf = (slug: string): Ppv | undefined => bySlug.get(slug);

/** 2016-12-29 → 29.12.2016, as AKPT writes dates. */
export const dateSq = (iso: string) => iso.split('-').reverse().join('.');
