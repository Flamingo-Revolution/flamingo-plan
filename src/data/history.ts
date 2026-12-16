/**
 * The history of local elections since 2000, for /zgjedhjet/, read from the CSV files in data/elections/ that
 * anyone can fix in Excel or LibreOffice (see the README there):
 *   zgjedhjet.csv  one row per election: date, turnout, notes, sources
 *   kryetaret.csv  one row per mayor elected: before 2015 every old unit (a bashki or komuna, today a njësi), with the
 *                  bashki it belongs to now; 2000 has only some county seats
 *   keshillat.csv  one row per council after 2015: seats per side, and who chaired it
 *   keshillat_partite.csv    seats per party in each council, from KQZ; must add up to the sides in keshillat.csv
 *   keshillat_ngjarje.csv    what happened in each council: boycotts, dissolution, dismissals, a new chair
 *   keshillat_aktiviteti.csv sessions and decisions of each council per calendar year
 * After 2015 the mayors come from the Mandatet tab, not from here. A malformed row stops the build with its line number.
 */
import type { Source } from '../editorial/types.ts';
import cyclesCsv from '../../data/elections/zgjedhjet.csv?raw';
import mayorsCsv from '../../data/elections/kryetaret.csv?raw';
import councilsCsv from '../../data/elections/keshillat.csv?raw';
import partiesCsv from '../../data/elections/keshillat_partite.csv?raw';
import eventsCsv from '../../data/elections/keshillat_ngjarje.csv?raw';
import activityCsv from '../../data/elections/keshillat_aktiviteti.csv?raw';

/** `ps` / `pd`: the party, or the coalition it led. */
export type Side = 'ps' | 'pd' | 'tjeter';
const sides = new Set<string>(['ps', 'pd', 'tjeter']);

/** Rows of a CSV as objects keyed by the header, with the line they start on. Handles quotes, commas and newlines in fields. */
export function parseCsv(text: string, file: string): (Record<string, string> & { _line: number })[] {
  const rows: string[][] = [];
  const starts: number[] = [];
  let row: string[] = [], field = '', quoted = false, line = 1, start = 1;
  text = text.replace(/^﻿/, '');
  // Excel in Albanian and most European locales saves CSV with semicolons: take the delimiter from the header
  const head = text.slice(0, text.search(/\r?\n/) >>> 0);
  const sep = (head.match(/;/g)?.length ?? 0) > (head.match(/,/g)?.length ?? 0) ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else { field += c; if (c === '\n') line++; }
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x.trim())) { rows.push(row); starts.push(start); }
      row = []; line++; start = line;
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim())) { rows.push(row); starts.push(start); }
  const [header, ...body] = rows;
  if (!header) throw new Error(`${file}: empty`);
  return body.map((r, n) => {
    if (r.length > header.length) throw new Error(`data/elections/${file}, line ${starts[n + 1]}: ${r.length} columns, the header has ${header.length}`);
    return Object.assign(Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])), { _line: starts[n + 1] });
  });
}

const fail = (file: string, line: number, msg: string): never => { throw new Error(`data/elections/${file}, line ${line}: ${msg}`); };
const int = (v: string, file: string, line: number, col: string) => (/^\d+$/.test(v) ? Number(v) : fail(file, line, `${col} must be a whole number, not "${v}"`));
const side = (v: string, file: string, line: number): Side | undefined =>
  !v ? undefined : sides.has(v) ? (v as Side) : fail(file, line, `krahu must be ps, pd or tjeter (or empty), not "${v}"`);
const source = (name: string, url: string): Source | undefined => (url ? { label: name || url, url } : undefined);

export interface Cycle {
  year: number;
  /** As written, in Albanian. */
  date: string;
  /** Turnout in percent. */
  turnout: number;
  /** Mayoralties elected: bashki and komuna before 2015, the 61 bashki after. */
  units: number;
  note: string;
  /** Where the sources disagree on the count of mayoralties. */
  summary?: string;
  sources: Source[];
}

export const cycles: Cycle[] = parseCsv(cyclesCsv, 'zgjedhjet.csv').map((r) => ({
  year: int(r.viti, 'zgjedhjet.csv', r._line, 'viti'),
  date: r.data,
  turnout: Number(r.pjesemarrja.replace(',', '.')) || fail('zgjedhjet.csv', r._line, `pjesemarrja must be a number, not "${r.pjesemarrja}"`),
  units: int(r.njesi, 'zgjedhjet.csv', r._line, 'njesi'),
  note: r.shenim,
  summary: r.shenim_burimesh || undefined,
  sources: r.burimet.split(';').map((s) => { const [label, url] = s.split('|').map((x) => x.trim()); return source(label, url ?? ''); }).filter((s): s is Source => !!s),
})).sort((a, b) => a.year - b.year);

export interface UnitRecord {
  /** Today's njësi administrative (its slug); null for the city-wide mayor of a bashki divided into njësi (Tirana, Kamëz). */
  unit: string | null;
  /** The unit was a bashki (a town), not a komuna. */
  town: boolean;
  mayor: string;
  /** As the source writes it: the party or the parties that backed the mayor. */
  party: string;
  /** Missing where the source gives no party. */
  side?: Side;
  source?: Source;
}

/** Mayors elected before 2015, by today's bashki, then by year. */
export const unitRecords: Record<string, Record<number, UnitRecord[]>> = {};
for (const r of parseCsv(mayorsCsv, 'kryetaret.csv')) {
  const year = int(r.viti, 'kryetaret.csv', r._line, 'viti');
  if (!r.bashkia) fail('kryetaret.csv', r._line, 'bashkia is empty');
  ((unitRecords[r.bashkia] ??= {})[year] ??= []).push({
    unit: r.njesia || null, town: r.qytet === 'po', mayor: r.kryetari, party: r.partia,
    side: side(r.krahu, 'kryetaret.csv', r._line), source: source(r.burimi_emri, r.burimi),
  });
}

/**
 * The municipal council of each bashki after 2015, as seats per side. Coalitions count for the party that led them
 * (ASHE for PS, APPD for PD), but LSI's seats in ASHE count with the others; in 2023 Bashkë Fitojmë and PD both count
 * for PD. In 2019 PD boycotted. `total` is the council's size as the source gives it, which can exceed the seats it lists.
 */
export interface Council {
  ps: number; pd: number; tjeter: number; total: number;
  /** 2019: the PS share of the council vote. */
  sharePs?: number;
  source?: Source;
  /** When someone checked the row against KQZ, if they did. */
  checked?: string;
  /** The chair of the council (kryetari i këshillit) elected at its first session. */
  chair?: { name: string; party?: string; source?: Source };
}
export const councilRecords: Record<string, Record<number, Council>> = {};
for (const r of parseCsv(councilsCsv, 'keshillat.csv')) {
  const n = (col: string) => int(r[col], 'keshillat.csv', r._line, col);
  const c: Council = { ps: n('ps'), pd: n('pd'), tjeter: n('te_tjera'), total: n('gjithsej'), source: source(r.burimi_emri, r.burimi), checked: r.kontrolluar_me_kqz || undefined };
  if (r.ps_perqindja) c.sharePs = Number(r.ps_perqindja.replace(',', '.'));
  if (c.ps + c.pd + c.tjeter > c.total) fail('keshillat.csv', r._line, `ps + pd + te_tjera is more than gjithsej (${c.total})`);
  if (r.kryetari_keshillit) c.chair = { name: r.kryetari_keshillit, party: r.partia_kryetarit || undefined, source: source(r.burimi_kryetarit_emri, r.burimi_kryetarit) };
  (councilRecords[r.bashkia] ??= {})[int(r.viti, 'keshillat.csv', r._line, 'viti')] = c;
}

/** Council years after 2015, and the calendar years each council sat (a council elected in June sits until the next). */
export const councilYears = [2015, 2019, 2023] as const;
export const councilOfYear = (year: number) => [...councilYears].reverse().find((y) => year >= y);

/** keshillat_partite.csv: the seats of each party (or list) in a council, as KQZ allocated them. */
export interface PartySeats { party: string; side: Side; seats: number; source?: Source }
export const partySeats: Record<string, Record<number, PartySeats[]>> = {};
for (const r of parseCsv(partiesCsv, 'keshillat_partite.csv')) {
  const f = 'keshillat_partite.csv';
  if (!r.partia) fail(f, r._line, 'partia is empty');
  const s = side(r.krahu, f, r._line) ?? fail(f, r._line, 'krahu is empty');
  ((partySeats[r.bashkia] ??= {})[int(r.viti, f, r._line, 'viti')] ??= []).push({ party: r.partia, side: s, seats: int(r.vende, f, r._line, 'vende'), source: source(r.burimi_emri, r.burimi) });
}
// The parties of a council must add up to its sides in keshillat.csv: a mismatch means one of the two files is wrong
for (const [slug, years] of Object.entries(partySeats)) for (const [year, list] of Object.entries(years)) {
  const c = councilRecords[slug]?.[Number(year)];
  const sum = (s: Side) => list.filter((p) => p.side === s).reduce((n, p) => n + p.seats, 0);
  const got = { ps: sum('ps'), pd: sum('pd'), tjeter: sum('tjeter') };
  if (!c) throw new Error(`data/elections/keshillat_partite.csv: ${slug} ${year} has parties but no row in keshillat.csv`);
  if (got.ps !== c.ps || got.pd !== c.pd || got.tjeter !== c.tjeter)
    throw new Error(`data/elections/keshillat_partite.csv: ${slug} ${year} adds up to ps ${got.ps}, pd ${got.pd}, te_tjera ${got.tjeter}; keshillat.csv says ${c.ps}, ${c.pd}, ${c.tjeter}. Fix the one that disagrees with KQZ.`);
}

/** keshillat_ngjarje.csv: what happened in a council: boycotts, dissolution, the mayor dismissed, the chair replaced. */
export const councilEventTypes = {
  bojkot: 'Bojkot',
  shperndarje: 'Këshilli u shpërnda',
  shkarkim: 'Shkarkim i kryetarit të bashkisë',
  'kryetar-keshilli': 'Ndryshim i kryetarit të këshillit',
  doreheqje: 'Dorëheqje',
  tjeter: 'Tjetër',
} as const;
export type CouncilEventType = keyof typeof councilEventTypes;
export interface CouncilEvent { date: string; until?: string; type: CouncilEventType; text: string; source?: Source }
export const councilEvents: Record<string, Record<number, CouncilEvent[]>> = {};
for (const r of parseCsv(eventsCsv, 'keshillat_ngjarje.csv')) {
  const f = 'keshillat_ngjarje.csv';
  if (!(r.lloji in councilEventTypes)) fail(f, r._line, `lloji must be one of ${Object.keys(councilEventTypes).join(', ')}, not "${r.lloji}"`);
  if (!/^\d{4}(-\d\d(-\d\d)?)?$/.test(r.data)) fail(f, r._line, `data must be 2021, 2021-03 or 2021-03-15, not "${r.data}"`);
  if (!r.pershkrimi) fail(f, r._line, 'pershkrimi is empty');
  ((councilEvents[r.bashkia] ??= {})[int(r.viti, f, r._line, 'viti')] ??= []).push({ date: r.data, until: r.deri || undefined, type: r.lloji as CouncilEventType, text: r.pershkrimi, source: source(r.burimi_emri, r.burimi) });
}
for (const y of Object.values(councilEvents)) for (const list of Object.values(y)) list.sort((a, b) => a.date.localeCompare(b.date));

/** keshillat_aktiviteti.csv: sessions held and decisions passed by a council in a calendar year. */
export interface CouncilYear { year: number; sessions?: number; decisions?: number; source?: Source }
export const councilActivity: Record<string, CouncilYear[]> = {};
for (const r of parseCsv(activityCsv, 'keshillat_aktiviteti.csv')) {
  const f = 'keshillat_aktiviteti.csv';
  const opt = (col: string) => (r[col] ? int(r[col], f, r._line, col) : undefined);
  (councilActivity[r.bashkia] ??= []).push({ year: int(r.viti, f, r._line, 'viti'), sessions: opt('mbledhje'), decisions: opt('vendime'), source: source(r.burimi_emri, r.burimi) });
}
for (const list of Object.values(councilActivity)) list.sort((a, b) => a.year - b.year);

/** Every source the history cites, once. */
export const historySources: Source[] = [...new Map([
  ...cycles.flatMap((c) => c.sources),
  ...Object.values(unitRecords).flatMap((y) => Object.values(y).flat().map((r) => r.source)),
  ...Object.values(councilRecords).flatMap((y) => Object.values(y).flatMap((c) => [c.source, c.chair?.source])),
  ...Object.values(partySeats).flatMap((y) => Object.values(y).flat().map((p) => p.source)),
  ...Object.values(councilEvents).flatMap((y) => Object.values(y).flat().map((e) => e.source)),
  ...Object.values(councilActivity).flat().map((a) => a.source),
].filter((s): s is Source => !!s).map((s) => [s.url, s])).values()];
