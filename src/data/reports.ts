/**
 * Citizen reports: what a resident can report about (the form on /<city>/raporto/) and where a report stands once the
 * team has read it (the Raportimet tab of the private reports workbook, shown on /harta/). Shared by the form, the map and
 * scripts/editorial.ts so a category or a status means the same thing everywhere.
 */
import { pillarKeys, pillars, type PillarKey } from './pillars.ts';
import type { GroupKey } from './groups.ts';

/** `group`: the basic of the plan (F1–F3, src/data/groups.ts) a report on it falls under; none for ideas and "Tjetër". */
export interface ReportCategory { value: string; label: string; short: string; color: string; group?: GroupKey }

/** The pillars by basic of the plan, as the catalogue groups the proposals on them. */
const pillarGroup: Record<PillarKey, GroupKey> = { kopshte: 'F1', shkolla: 'F1', shendeti: 'F1', loje: 'F1', kulture: 'F1', gjelberim: 'F3', transport: 'F3' };

export const reportCategories: ReportCategory[] = [
  { value: 'sherbim', label: 'Një shërbim: kopsht, shkollë, park, autobus…', short: 'Shërbim', color: '#ff69b8', group: 'F1' },
  ...pillarKeys.map((k) => ({ value: k, label: pillars[k].short, short: pillars[k].short, color: pillars[k].color, group: pillarGroup[k] })),
  { value: 'uji', label: 'Uji', short: 'Uji', color: '#4aa3c7', group: 'F3' },
  { value: 'permbytjet', label: 'Përmbytjet & kanalizimet', short: 'Përmbytje', color: '#2b5f8a', group: 'F3' },
  { value: 'mbetjet', label: 'Mbetjet', short: 'Mbetjet', color: '#8a7f3a', group: 'F3' },
  { value: 'rruget', label: 'Rrugë & trotuare', short: 'Rrugë', color: '#7d7d7d', group: 'F3' },
  { value: 'ndricimi', label: 'Ndriçimi', short: 'Ndriçim', color: '#f2d43b', group: 'F3' },
  { value: 'urbanistika', label: 'Ndërtime & urbanistikë', short: 'Urbanistikë', color: '#c46b3a', group: 'F2' },
  { value: 'qeverisja', label: 'Korrupsion & qeverisje', short: 'Qeverisje', color: '#050505', group: 'F2' },
  { value: 'ide', label: 'Një ide', short: 'Ide', color: '#ff69b8' },
  { value: 'tjeter', label: 'Tjetër', short: 'Tjetër', color: '#ffffff' },
];

/**
 * Where a published report stands. A report is published only once the team has read it and set one of these; until
 * then (`statusi` empty or "në shqyrtim"), or when it is not fit to publish ("nuk publikohet"), it stays out of the site.
 * Colours are CSS values or custom property names, resolved in the browser so they follow the theme.
 */
export type ReportStatus = 'hapur' | 'ne-proces' | 'zgjidhur';
export const reportStatuses: Record<ReportStatus, { label: string; plural: string; sheet: string; color: string; hint: string }> = {
  hapur: { label: 'I hapur', plural: 'Të hapura', sheet: 'i hapur', color: '--primary', hint: 'I verifikuar, pret zgjidhje.' },
  'ne-proces': { label: 'Në proces', plural: 'Në proces', sheet: 'në proces', color: '--secondary', hint: 'Ekipi ose bashkia po merret me të.' },
  zgjidhur: { label: 'I zgjidhur', plural: 'Të zgjidhura', sheet: 'i zgjidhur', color: '#3f9b6b', hint: 'Problemi u zgjidh, sipas banorëve ose ekipit.' },
};
export const reportStatusKeys = Object.keys(reportStatuses) as ReportStatus[];
/** Sheet values that keep a row off the site. */
export const unpublishedSheet = ['në shqyrtim', 'nuk publikohet'];
