/**
 * The CSV readers and the writer of the site. `csvRows` reads the source files at build time, as objects; `parseCsv` and
 * `toCsv` serve the data explorer in the browser and the city workbook.
 */

/** Rows of a CSV as objects keyed by the header, with the line they start on. Handles quotes, commas and newlines in fields. */
export function csvRows(text: string, file: string): (Record<string, string> & { _line: number })[] {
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
    if (r.length > header.length) throw new Error(`${file}, line ${starts[n + 1]}: ${r.length} columns, the header has ${header.length}`);
    return Object.assign(Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])), { _line: starts[n + 1] });
  });
}

/**
 * Columns and rows as plain lists (RFC 4180: quoted fields, doubled quotes, line breaks inside quotes, a leading BOM).
 * Runs in the browser too; the files are at most a few MB.
 */
export function parseCsv(text: string): { columns: string[]; rows: string[][] } {
  const out: string[][] = [];
  let row: string[] = [], field = '', quoted = false;
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      out.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); out.push(row); }
  const [columns = [], ...rows] = out.filter((r) => r.length > 1 || r[0] !== '');
  return { columns, rows };
}

const cell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export const toCsv = (columns: string[], rows: string[][]) =>
  [columns, ...rows].map((r) => r.map((v) => cell(v ?? '')).join(',')).join('\n') + '\n';
