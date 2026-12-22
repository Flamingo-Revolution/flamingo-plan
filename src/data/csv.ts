/**
 * A small CSV reader and writer for the data explorer (RFC 4180: quoted fields, doubled quotes, line breaks inside
 * quotes, a leading BOM). Runs in the browser; the files are at most a few MB.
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
