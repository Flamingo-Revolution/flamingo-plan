/**
 * Volunteer sign-up sheet, A4 to print at home: a table for 14 people (name, phone, neighbourhood, how they can help,
 * a box for consent), the consent text below it, and a QR code to sign up online instead.
 */
import { big, brand, imprint, c, display, eyebrow, formats, h, mm, page, qr, shortUrl, siteUrl, themes, type Design } from '../kit.ts';

const ROWS = 14;
/** Column widths in layout px: 760 px inside the margins, less the table's border (6) and the lines between columns (10). */
const cols: [string, number][] = [['Nr', 36], ['Emri dhe mbiemri', 226], ['Telefoni', 146], ['Lagjja', 122], ['Si ndihmoj', 140], ['Pranoj*', 74]];

export const signupA4: Design = {
  format: formats.a4sheet,
  fields: ['emri', 'regjistrimi', 'pelqimi', 'pergjegjesia'],
  options: ['tema', 'logo'],
  build: (x, t, o) => {
    const th = themes[o.tema];
    const url = siteUrl('fushata/vullnetaret/');
    const row = (cells: (string | null)[], head = false) => h('div', { height: head ? 40 : 46, borderBottom: `2px solid ${c.ink}`, background: head ? c.soft : c.white },
      ...cols.map(([, w], i) => h('div', { width: w, boxSizing: 'border-box', flexShrink: 0, alignItems: 'center', justifyContent: i === 0 || i === cols.length - 1 ? 'center' : 'flex-start', padding: '0 8px', borderLeft: i ? `2px solid ${c.ink}` : 'none', fontSize: head ? 12 : 14, fontWeight: 700, letterSpacing: head ? '0.06em' : 0, textTransform: head ? 'uppercase' : 'none', color: head ? c.ink : '#9a9a94' },
        cells[i] === null ? h('div', { width: 20, height: 20, border: `2px solid ${c.ink}`, background: c.white }) : cells[i])));
    return [page(formats.a4sheet, c.white, 10, { gap: 16 },
      h('div', { flexDirection: 'column', gap: 10, padding: '22px 26px', background: th.bg, color: th.text, border: `4px solid ${c.ink}` },
        h('div', { justifyContent: 'space-between', alignItems: 'center' },
          eyebrow(14, th.text, `Plani27 · ${t.emri}`),
          h('div', { padding: '6px 10px', background: c.white }, brand(o, 30))),
        big(52, th.name, t.regjistrimi),
        h('div', { fontSize: 16, fontWeight: 600, lineHeight: 1.35 }, 'Shkruaj emrin dhe si mund të ndihmosh: derë më derë, stenda, rrjete, transport, ide. Të kontaktojmë ne.')),
      h('div', { flexDirection: 'column', border: `3px solid ${c.ink}`, borderBottom: 'none' },
        row(cols.map(([l]) => l), true),
        ...Array.from({ length: ROWS }, (_, i) => row([String(i + 1), '', '', '', '', null]))),
      h('div', { fontSize: 12, fontWeight: 600, lineHeight: 1.4, color: c.muted }, `* ${t.pelqimi}`),
      h('div', { marginTop: 'auto', alignItems: 'center', gap: 20, paddingTop: 12, borderTop: `3px solid ${c.ink}` },
        qr(url, mm(20)),
        h('div', { flexDirection: 'column', gap: 4, flexShrink: 1 },
          h('div', { fontFamily: display, fontSize: 22, fontWeight: 700 }, 'Ose regjistrohu vetë, në telefon'),
          h('div', { fontSize: 14, fontWeight: 700, color: c.strong }, shortUrl(url)),
          imprint(t, 11, c.ink))),
    )];
  },
};
