/**
 * A4 notice with tear-off tabs, for the boards of apartment blocks, universities and bars: the question, how reporting
 * works, what the city lacks, and seven tabs along the bottom, each with a QR code to the city's Raporto form.
 * Printed at home, no bleed: everything stays 10 mm inside the sheet.
 */
import { big, brand, imprint, c, dashes, display, eyebrow, formats, h, lacksOf, mm, noFigure, page, qr, shortUrl, sourceLine, type Design } from '../kit.ts';

const TABS = 7;
const W = mm(210 - 20);

export const noticeA4: Design = {
  format: formats.a4sheet,
  fields: ['emri', 'zgjedhjet', 'pyetja', 'njoftimi', 'mungesat', 'burimet', 'shqyej', 'pergjegjesia'],
  options: ['logo'],
  build: (x, t, o) => {
    const lacks = lacksOf(t);
    const tab = h('div', { width: W / TABS, height: mm(52), flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8 },
      qr(x.reportUrl, mm(21)),
      h('div', { fontSize: 15, fontWeight: 700 }, 'Raporto'),
      h('div', { fontSize: 11, color: c.muted }, t.emri));
    const tabs = Array.from({ length: TABS }, (_, i) => [i > 0 && dashes(mm(52), true), tab]).flat();
    return [page(formats.a4sheet, c.white, 10, { gap: 0 },
      h('div', { flexDirection: 'column', flexGrow: 1, padding: '36px 40px', background: c.pink, border: `5px solid ${c.ink}`, gap: 22 },
        h('div', { justifyContent: 'space-between', alignItems: 'center' },
          eyebrow(15, c.ink, t.zgjedhjet),
          h('div', { fontSize: 17, fontWeight: 700 }, `Bashkia ${t.emri}`)),
        big(92, c.ink, t.pyetja, { lineHeight: 0.98 }),
        t.njoftimi && h('div', { fontSize: 22, fontWeight: 600, lineHeight: 1.35 }, t.njoftimi),
        lacks.length > 0 && h('div', { flexDirection: 'column', gap: 10, padding: '18px 22px', background: c.white, border: `4px solid ${c.ink}` },
          h('div', { fontFamily: display, fontSize: 24, fontWeight: 700 }, `Në ${t.emri} sot:`),
          ...lacks.map((l) => h('div', { alignItems: 'center', gap: 16 },
            l.value ? big(40, c.strong, l.value, { width: 100, flexShrink: 0 }) : h('div', { width: 100, flexShrink: 0 }, noFigure(32)),
            h('div', { fontSize: 17, fontWeight: 500, lineHeight: 1.3 }, l.text))),
          sourceLine(t, 11)),
        h('div', { marginTop: 'auto', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20 },
          h('div', { flexDirection: 'column', gap: 6, flexShrink: 1 },
            h('div', { fontFamily: display, fontSize: 30, fontWeight: 700 }, t.shqyej),
            h('div', { fontSize: 16, fontWeight: 600, color: c.plum }, 'Emri yt nuk publikohet.'),
            h('div', { fontSize: 16, fontWeight: 700 }, shortUrl(x.reportUrl.split('?')[0])),
            imprint(t, 12, c.ink)),
          h('div', { padding: '8px 12px', background: c.white, border: `3px solid ${c.ink}`, flexShrink: 0 }, brand(o, o.logo ? 34 : 44)))),
      h('div', { alignItems: 'center', gap: 10, marginTop: mm(4) },
        h('div', { fontSize: 12, fontWeight: 600, color: c.muted, flexShrink: 0 }, 'Prit këtu'), dashes(W - 80)),
      h('div', {}, ...tabs),
    )];
  },
};
